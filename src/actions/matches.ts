'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { requireAuthContext } from '@/lib/supabase/auth';
import { formatarDataHoraBR, formatarMoedaBRL } from '@/lib/format';
import { getWhatsAppProvider } from '@/lib/whatsapp/provider';

const AtualizarFunilSchema = z.object({
  matchId: z.string().uuid('Identificador de oportunidade inválido.'),
  statusFunil: z.enum(['novo', 'em_analise', 'participando', 'descartado', 'vencido']),
  redirectTo: z.string().optional(),
});

const SalvarNotasSchema = z.object({
  matchId: z.string().uuid('Identificador de oportunidade inválido.'),
  notasInternas: z.string().trim().max(4000, 'Anotação excede o limite de 4000 caracteres.'),
});

const EnviarWhatsAppSchema = z.object({
  matchId: z.string().uuid('Identificador de oportunidade inválido.'),
});

function destinoSeguro(path: string | undefined, fallback: string): string {
  if (!path) return fallback;
  return path.startsWith('/') && !path.startsWith('//') ? path : fallback;
}

export async function atualizarStatusFunilAction(formData: FormData): Promise<void> {
  const auth = await requireAuthContext();

  const parsed = AtualizarFunilSchema.safeParse({
    matchId: formData.get('oportunidade_id') ?? formData.get('matchId'),
    statusFunil: formData.get('status') ?? formData.get('statusFunil'),
    redirectTo: formData.get('redirectTo') ? String(formData.get('redirectTo')) : undefined,
  });

  if (!parsed.success) {
    redirect('/dashboard?erro=dados_invalidos');
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from('matches_oportunidades')
    .update({ status_funil: parsed.data.statusFunil })
    .eq('id', parsed.data.matchId)
    .eq('tenant_id', auth.tenantId);

  if (error) {
    const dest = destinoSeguro(parsed.data.redirectTo, '/dashboard');
    redirect(`${dest}?erro=${encodeURIComponent('Erro ao atualizar status no funil.')}`);
  }

  revalidatePath('/dashboard');
  revalidatePath(`/oportunidades/${parsed.data.matchId}`);

  if (parsed.data.redirectTo) {
    redirect(destinoSeguro(parsed.data.redirectTo, '/dashboard'));
  }
}

export async function salvarNotasInternasAction(formData: FormData): Promise<void> {
  const auth = await requireAuthContext();

  const parsed = SalvarNotasSchema.safeParse({
    matchId: formData.get('oportunidade_id') ?? formData.get('matchId'),
    notasInternas: String(formData.get('anotacoes') ?? formData.get('notasInternas') ?? ''),
  });

  if (!parsed.success) {
    redirect('/dashboard?erro=nota_invalida');
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from('matches_oportunidades')
    .update({ notas_internas: parsed.data.notasInternas || null })
    .eq('id', parsed.data.matchId)
    .eq('tenant_id', auth.tenantId);

  if (error) {
    redirect(
      `/oportunidades/${parsed.data.matchId}?erro=${encodeURIComponent('Não foi possível salvar a anotação.')}`
    );
  }

  revalidatePath(`/oportunidades/${parsed.data.matchId}`);
  redirect(
    `/oportunidades/${parsed.data.matchId}?nota_msg=${encodeURIComponent('Anotação salva com sucesso.')}`
  );
}

export async function enviarResumoWhatsAppAction(formData: FormData): Promise<void> {
  const auth = await requireAuthContext();

  const parsed = EnviarWhatsAppSchema.safeParse({
    matchId: formData.get('oportunidade_id') ?? formData.get('matchId'),
  });

  if (!parsed.success) {
    redirect('/dashboard?erro=dados_invalidos');
  }

  const supabase = await createClient();

  const { data: match, error: errMatch } = await supabase
    .from('matches_oportunidades')
    .select(
      'id, score_aderencia, resumo_ia_json, perfil_id, oportunidades(nome_orgao, municipio_nome, uf, modalidade, numero_processo, ano, valor_estimado, valor_sigiloso, data_encerramento, url_oficial)'
    )
    .eq('id', parsed.data.matchId)
    .eq('tenant_id', auth.tenantId)
    .single();

  if (errMatch || !match) {
    redirect('/dashboard?erro=oportunidade_nao_encontrada');
  }

  // Busca número de WhatsApp configurado no perfil ativo do tenant
  const { data: perfil } = await supabase
    .from('perfis_monitoramento')
    .select('whatsapp_destino')
    .eq('tenant_id', auth.tenantId)
    .not('whatsapp_destino', 'is', null)
    .order('atualizado_em', { ascending: false })
    .limit(1)
    .maybeSingle();

  const destino = perfil?.whatsapp_destino;
  if (!destino) {
    redirect(
      `/oportunidades/${parsed.data.matchId}?wa_msg=${encodeURIComponent(
        'Cadastre um número de WhatsApp em Perfis de Monitoramento antes de enviar.'
      )}`
    );
  }

  const opRaw = match.oportunidades as unknown as Record<string, unknown> | Array<Record<string, unknown>>;
  const op = Array.isArray(opRaw) ? opRaw[0] : opRaw;
  const resumoJson = (match.resumo_ia_json ?? {}) as { resumo_executivo?: string };

  const texto = [
    `*RastrearGov — Alerta (${match.score_aderencia ?? 0}% Aderência)*`,
    `*Órgão:* ${String(op?.nome_orgao ?? '')} (${String(op?.municipio_nome ?? '')} - ${String(op?.uf ?? '')})`,
    `*Modalidade:* ${String(op?.modalidade ?? '')} | Proc. ${String(op?.numero_processo ?? '')}/${String(op?.ano ?? '')}`,
    `*Valor:* ${formatarMoedaBRL(op?.valor_estimado as number | null, Boolean(op?.valor_sigiloso))}`,
    `*Encerramento:* ${formatarDataHoraBR(op?.data_encerramento as string | null)}`,
    `*Resumo IA:* ${resumoJson.resumo_executivo ?? 'Ver detalhes no painel.'}`,
    `*Edital oficial:* ${String(op?.url_oficial ?? '')}`,
  ].join('\n');

  const provider = getWhatsAppProvider();
  const envio = await provider.enviarMensagem(destino, texto);

  if (!envio.ok) {
    redirect(
      `/oportunidades/${parsed.data.matchId}?wa_msg=${encodeURIComponent(
        `Falha ao enviar via ${envio.provider}: ${envio.erro ?? 'erro desconhecido'}`
      )}`
    );
  }

  const feedback =
    envio.provider === 'simulado'
      ? `Envio simulado para +${destino} (configure EVOLUTION_API_URL no .env.local para disparo real).`
      : `Resumo enviado no WhatsApp (+${destino}) com sucesso!`;

  redirect(`/oportunidades/${parsed.data.matchId}?wa_msg=${encodeURIComponent(feedback)}`);
}