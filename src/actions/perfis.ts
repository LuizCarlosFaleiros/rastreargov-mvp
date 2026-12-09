'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { requireAuthContext } from '@/lib/supabase/auth';
import { getWhatsAppProvider } from '@/lib/whatsapp/provider';
import { normalizarTelefoneBrasilE164 } from '@/lib/telefone';
import { executarMatchingImediatoPerfil } from '@/lib/matching-imediato';

function parseListaTexto(values: FormDataEntryValue[]): string[] {
  return values
    .flatMap((v) => String(v).split(/[\n,;]+/))
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

function parseNumeroOpcional(raw: FormDataEntryValue | null): number | null {
  if (!raw) return null;
  const limpo = String(raw)
    .replace(/[R$\s.]/g, '')
    .replace(',', '.')
    .trim();
  if (!limpo) return null;
  const num = Number(limpo);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

function buildPerfisUrl(params: Record<string, string | undefined>): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v) qs.set(k, v);
  }
  const query = qs.toString();
  return query ? `/perfis?${query}` : '/perfis';
}

const SalvarPerfilSchema = z.object({
  perfilId: z.string().uuid().optional(),
  nomePerfil: z.string().trim().min(2, 'Informe um nome para o perfil.').max(120),
  ativo: z.boolean(),
  palavrasPositivas: z.array(z.string().min(1).max(60)).min(1, 'Informe ao menos 1 palavra-chave positiva.'),
  palavrasNegativas: z.array(z.string().min(1).max(60)),
  ufs: z.array(z.string().length(2)),
  codigosIbge: z.array(z.string().regex(/^\d{7}$/, 'Código IBGE deve ter 7 dígitos.')),
  valorMinimo: z.number().nonnegative().nullable(),
  valorMaximo: z.number().nonnegative().nullable(),
  whatsappAtivo: z.boolean(),
  whatsappDestino: z.string().regex(/^\d{12,13}$/).nullable(),
});

export async function salvarPerfilAction(formData: FormData): Promise<void> {
  const auth = await requireAuthContext();

  const perfilIdRaw = formData.get('perfil_id') ?? formData.get('perfilId');
  const perfilIdStr = perfilIdRaw && String(perfilIdRaw).trim() ? String(perfilIdRaw).trim() : undefined;

  const nacional = formData.get('nacional') === 'on' || formData.get('nacional') === 'true';
  const ufsBrutas = parseListaTexto(formData.getAll('ufs'))
    .map((uf) => uf.toUpperCase())
    .filter((uf) => /^[A-Z]{2}$/.test(uf));

  const municipiosLista = parseListaTexto([
    ...formData.getAll('municipios'),
    ...formData.getAll('codigos_ibge'),
  ])
    .map((c) => c.replace(/\D/g, ''))
    .filter((c) => c.length > 0);

  const telefoneRaw = formData.get('whatsapp_numero') ?? formData.get('whatsapp_destino');
  const telefoneDigitos = String(telefoneRaw ?? '').replace(/\D/g, '');
  const telefoneNormalizado = normalizarTelefoneBrasilE164(telefoneRaw);

  if (telefoneDigitos.length > 0 && !telefoneNormalizado) {
    redirect(
      buildPerfisUrl({
        id: perfilIdStr,
        erro: 'Informe um número de WhatsApp real válido com DDD.',
      })
    );
  }

  const parsed = SalvarPerfilSchema.safeParse({
    perfilId: perfilIdStr,
    nomePerfil: String(formData.get('nome') ?? formData.get('nome_perfil') ?? '').trim(),
    ativo: formData.get('ativo') === 'on' || formData.get('ativo') === 'true',
    palavrasPositivas: parseListaTexto(formData.getAll('palavras_positivas')),
    palavrasNegativas: parseListaTexto(formData.getAll('palavras_negativas')),
    ufs: nacional ? [] : ufsBrutas.length > 0 ? Array.from(new Set(ufsBrutas)) : ['SP'],
    codigosIbge: municipiosLista,
    valorMinimo: parseNumeroOpcional(formData.get('valor_minimo')),
    valorMaximo: parseNumeroOpcional(formData.get('valor_maximo')),
    whatsappAtivo: formData.get('whatsapp_ativo') === 'on' || formData.get('whatsapp_ativo') === 'true',
    whatsappDestino: telefoneNormalizado,
  });

  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message ?? 'Verifique os campos do perfil.';
    redirect(buildPerfisUrl({ id: perfilIdStr, erro: msg }));
  }

  const supabase = await createClient();

  if (!parsed.data.perfilId) {
    const emTrialValido =
      auth.empresa.statusAssinatura === 'trial' &&
      (!auth.empresa.trialAte || new Date(auth.empresa.trialAte).getTime() > Date.now());

    if (!emTrialValido && !auth.isSuperAdmin) {
      const [{ count: totalPerfis }, { data: planoRow }] = await Promise.all([
        supabase
          .from('perfis_monitoramento')
          .select('id', { count: 'exact', head: true })
          .eq('tenant_id', auth.tenantId),
        supabase
          .from('planos_saas')
          .select('limite_perfis, nome')
          .ilike('slug', auth.empresa.plano)
          .maybeSingle(),
      ]);

      const limite = Number(planoRow?.limite_perfis ?? 2);
      if ((totalPerfis ?? 0) >= limite) {
        redirect(
          buildPerfisUrl({
            erro: `Seu plano atual permite até ${limite} radares. Faça upgrade em /assinatura para criar mais.`,
          })
        );
      }
    }
  }

  const podeEnviarWhatsApp = Boolean(parsed.data.whatsappAtivo && parsed.data.whatsappDestino);

  const payload = {
    tenant_id: auth.tenantId,
    nome_perfil: parsed.data.nomePerfil,
    ativo: parsed.data.ativo,
    palavras_positivas: parsed.data.palavrasPositivas,
    palavras_negativas: parsed.data.palavrasNegativas,
    ufs: parsed.data.ufs,
    codigos_ibge: parsed.data.codigosIbge,
    valor_minimo: parsed.data.valorMinimo,
    valor_maximo: parsed.data.valorMaximo,
    whatsapp_destino: parsed.data.whatsappDestino,
    whatsapp_opt_in: podeEnviarWhatsApp,
    ...(podeEnviarWhatsApp ? { whatsapp_opt_in_em: new Date().toISOString() } : {}),
  };

  if (parsed.data.perfilId) {
    const { error } = await supabase
      .from('perfis_monitoramento')
      .update(payload)
      .eq('id', parsed.data.perfilId)
      .eq('tenant_id', auth.tenantId);

    if (error) {
      redirect(
        buildPerfisUrl({
          id: parsed.data.perfilId,
          erro: 'Erro ao atualizar perfil de monitoramento.',
        })
      );
    }

    const { inseridos } = await executarMatchingImediatoPerfil({
      tenantId: auth.tenantId,
      perfilId: parsed.data.perfilId,
      limite: 30,
    });

    revalidatePath('/perfis');
    revalidatePath('/dashboard');
    const msg =
      inseridos > 0
        ? `Perfil salvo! ${inseridos} nova(s) licitação(ões) adicionada(s) ao Dashboard.`
        : 'Perfil salvo com sucesso!';
    redirect(buildPerfisUrl({ id: parsed.data.perfilId, sucesso: msg }));
  } else {
    const { data: criado, error } = await supabase
      .from('perfis_monitoramento')
      .insert(payload)
      .select('id')
      .single();

    if (error || !criado) {
      redirect(buildPerfisUrl({ erro: 'Erro ao criar perfil de monitoramento.' }));
    }

    const { inseridos } = await executarMatchingImediatoPerfil({
      tenantId: auth.tenantId,
      perfilId: criado.id,
      limite: 30,
    });

    revalidatePath('/perfis');
    revalidatePath('/dashboard');
    const msg =
      inseridos > 0
        ? `Novo radar criado! ${inseridos} licitação(ões) já disponível(is) no Dashboard.`
        : 'Novo radar criado com sucesso!';
    redirect(buildPerfisUrl({ id: criado.id, sucesso: msg }));
  }
}

export async function salvarWhatsAppConfigAction(formData: FormData): Promise<void> {
  const auth = await requireAuthContext();
  const perfilId = String(formData.get('perfil_id') ?? '').trim();
  const telefone = normalizarTelefoneBrasilE164(formData.get('whatsapp_numero'));

  if (!telefone) {
    redirect(
      buildPerfisUrl({
        id: perfilId || undefined,
        erro: 'Informe um número de WhatsApp real válido com DDD.',
      })
    );
  }

  const supabase = await createClient();
  const query = supabase
    .from('perfis_monitoramento')
    .update({
      whatsapp_destino: telefone,
      whatsapp_opt_in: true,
      whatsapp_opt_in_em: new Date().toISOString(),
    })
    .eq('tenant_id', auth.tenantId);

  const { error } = perfilId ? await query.eq('id', perfilId) : await query;

  if (error) {
    redirect(
      buildPerfisUrl({
        id: perfilId || undefined,
        erro: 'Erro ao salvar número de WhatsApp.',
      })
    );
  }

  revalidatePath('/perfis');
  redirect(
    buildPerfisUrl({
      id: perfilId || undefined,
      sucesso: 'Configuração de WhatsApp salva!',
    })
  );
}

export async function enviarAlertaTesteWhatsAppAction(formData: FormData): Promise<void> {
  const auth = await requireAuthContext();
  const perfilId = String(formData.get('perfil_id') ?? '').trim() || undefined;
  const whatsappAtivo =
    formData.get('whatsapp_ativo') === 'on' || formData.get('whatsapp_ativo') === 'true';
  const telefoneForm = normalizarTelefoneBrasilE164(formData.get('whatsapp_numero'));

  const supabase = await createClient();
  let destino = telefoneForm;

  if (!destino) {
    const query = supabase
      .from('perfis_monitoramento')
      .select('whatsapp_destino')
      .eq('tenant_id', auth.tenantId)
      .not('whatsapp_destino', 'is', null)
      .limit(1);

    const { data: perfil } = perfilId
      ? await query.eq('id', perfilId).maybeSingle()
      : await query.maybeSingle();

    destino = perfil?.whatsapp_destino ?? null;
  }

  if (!destino) {
    redirect(
      buildPerfisUrl({
        id: perfilId,
        teste_erro: 'Informe um número de WhatsApp válido com DDD antes de testar.',
      })
    );
  }

  // Sincroniza número e status do canal WhatsApp no perfil ao testar
  if (perfilId) {
    await supabase
      .from('perfis_monitoramento')
      .update({
        whatsapp_destino: destino,
        whatsapp_opt_in: whatsappAtivo,
        ...(whatsappAtivo ? { whatsapp_opt_in_em: new Date().toISOString() } : {}),
      })
      .eq('id', perfilId)
      .eq('tenant_id', auth.tenantId);
  }

  const provider = getWhatsAppProvider();
  const envio = await provider.enviarMensagem(
    destino,
    `*RastrearGov — Alerta de Teste*\nCanal ativo para *${auth.empresa.nomeFantasia || auth.empresa.razaoSocial}*. Você receberá aqui os editais com alta aderência.`
  );

  revalidatePath('/perfis');

  if (!envio.ok) {
    redirect(
      buildPerfisUrl({
        id: perfilId,
        teste_erro: `Falha no envio WhatsApp: ${envio.erro ?? 'erro desconhecido'}`,
      })
    );
  }

  const msg =
    envio.provider === 'simulado'
      ? `Teste simulado para +${destino}. Configure EVOLUTION_API_URL, EVOLUTION_API_KEY e EVOLUTION_INSTANCE_NAME na Vercel para disparo real.`
      : `Alerta de teste enviado com sucesso para +${destino}!`;

  redirect(
    buildPerfisUrl({
      id: perfilId,
      teste_sucesso: msg,
    })
  );
}