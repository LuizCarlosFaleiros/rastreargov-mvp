import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

import { createClient } from '@supabase/supabase-js';
import { getWhatsAppProvider } from '../../src/lib/whatsapp/provider';
import { formatarDataHoraBR, formatarMoedaBRL } from '../../src/lib/format';
import type { ResumoIA } from '../../src/lib/schemas/oportunidade';

const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? '')
  .trim()
  .replace(/^["']|["']$/g, '');
const SUPABASE_SERVICE_ROLE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? '')
  .trim()
  .replace(/^["']|["']$/g, '');
const APP_URL = (process.env.NEXT_PUBLIC_APP_URL || 'https://rastreargov.vercel.app').replace(/\/$/, '');
const SCORE_MINIMO = Number(process.env.ALERT_MIN_SCORE || 70);
const LIMITE_ENVIOS_POR_CICLO = Number(process.env.MAX_ALERTS_PER_RUN || 10);

if (!SUPABASE_URL.startsWith('https://') || !SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error(
    'Secret NEXT_PUBLIC_SUPABASE_URL inválido (deve começar com https://...supabase.co) ou SUPABASE_SERVICE_ROLE_KEY ausente.'
  );
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

interface TenantStatus {
  status_assinatura: string;
  trial_ate: string | null;
}

interface MatchParaAlerta {
  id: string;
  tenant_id: string;
  score_aderencia: number;
  resumo_ia_json: ResumoIA | null;
  tenants: TenantStatus | TenantStatus[] | null;
  perfis_monitoramento:
    | {
        nome_perfil: string;
        ativo: boolean;
        whatsapp_destino: string | null;
        whatsapp_opt_in: boolean;
      }
    | Array<{
        nome_perfil: string;
        ativo: boolean;
        whatsapp_destino: string | null;
        whatsapp_opt_in: boolean;
      }>
    | null;
  oportunidades:
    | {
        nome_orgao: string;
        municipio_nome: string | null;
        uf: string;
        modalidade: string;
        valor_estimado: number | null;
        valor_sigiloso: boolean;
        data_encerramento: string | null;
      }
    | Array<{
        nome_orgao: string;
        municipio_nome: string | null;
        uf: string;
        modalidade: string;
        valor_estimado: number | null;
        valor_sigiloso: boolean;
        data_encerramento: string | null;
      }>
    | null;
}

function tenantAcessoAtivo(tenant: TenantStatus | null): boolean {
  if (!tenant) return false;
  if (tenant.status_assinatura === 'ativa') return true;
  if (tenant.status_assinatura === 'trial') {
    if (!tenant.trial_ate) return true;
    return new Date(tenant.trial_ate).getTime() > Date.now();
  }
  return false;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function montarMensagemWhatsApp(match: {
  id: string;
  score: number;
  orgao: string;
  local: string;
  modalidade: string;
  valor: string;
  prazo: string;
  resumo: string;
  exigencias: string[];
}): string {
  const linhas = [
    `*RastrearGov • ${match.score}% Aderência*`,
    `*${match.local}* — ${match.modalidade}`,
    `Órgão: ${match.orgao}`,
    `Valor estimado: *${match.valor}*`,
    `Prazo: ${match.prazo}`,
    '',
    match.resumo,
  ];

  if (match.exigencias.length > 0) {
    linhas.push('', `*Atenção:* ${match.exigencias.slice(0, 3).join(' • ')}`);
  }

  linhas.push('', `Ver detalhes e edital:\n${APP_URL}/oportunidades/${match.id}`);
  return linhas.join('\n');
}

async function main() {
  console.log(`[ALERTAS] Buscando matches com score >= ${SCORE_MINIMO}%...`);

  const { data: rawMatches, error: errMatches } = await supabase
    .from('matches_oportunidades')
    .select(
      'id, tenant_id, score_aderencia, resumo_ia_json, tenants(status_assinatura, trial_ate), perfis_monitoramento(nome_perfil, ativo, whatsapp_destino, whatsapp_opt_in), oportunidades(nome_orgao, municipio_nome, uf, modalidade, valor_estimado, valor_sigiloso, data_encerramento)'
    )
    .gte('score_aderencia', SCORE_MINIMO)
    .eq('status_funil', 'novo')
    .order('score_aderencia', { ascending: false })
    .limit(50);

  if (errMatches) {
    throw new Error(`Erro ao buscar matches para alerta: ${errMatches.message}`);
  }

  const candidatos = ((rawMatches ?? []) as unknown as MatchParaAlerta[])
    .map((row) => {
      const tenant = Array.isArray(row.tenants) ? row.tenants[0] ?? null : row.tenants;
      const perfil = Array.isArray(row.perfis_monitoramento)
        ? row.perfis_monitoramento[0]
        : row.perfis_monitoramento;
      const op = Array.isArray(row.oportunidades) ? row.oportunidades[0] : row.oportunidades;

      if (!tenantAcessoAtivo(tenant)) return null;
      if (!perfil || !op) return null;
      if (!perfil.ativo || !perfil.whatsapp_opt_in || !perfil.whatsapp_destino) return null;

      return { ...row, perfil, op };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  if (candidatos.length === 0) {
    console.log('[ALERTAS] Nenhum match elegível com assinatura ativa e WhatsApp habilitado.');
    return;
  }

  const matchIds = candidatos.map((c) => c.id);
  const { data: jaEnviados, error: errLog } = await supabase
    .from('notificacoes_log')
    .select('match_id')
    .in('match_id', matchIds)
    .eq('status_envio', 'enviado');

  if (errLog) {
    throw new Error(`Erro ao consultar notificacoes_log: ${errLog.message}`);
  }

  const enviadosSet = new Set((jaEnviados ?? []).map((r) => r.match_id as string));
  const pendentes = candidatos
    .filter((c) => !enviadosSet.has(c.id))
    .slice(0, LIMITE_ENVIOS_POR_CICLO);

  if (pendentes.length === 0) {
    console.log('[ALERTAS] Todos os matches elegíveis já foram notificados anteriormente.');
    return;
  }

  const provider = getWhatsAppProvider();
  let totalEnviados = 0;

  for (const item of pendentes) {
    const destino = item.perfil.whatsapp_destino!;
    const local = item.op.municipio_nome ? `${item.op.municipio_nome} - ${item.op.uf}` : item.op.uf;
    const texto = montarMensagemWhatsApp({
      id: item.id,
      score: item.score_aderencia,
      orgao: item.op.nome_orgao,
      local,
      modalidade: item.op.modalidade,
      valor: formatarMoedaBRL(item.op.valor_estimado, item.op.valor_sigiloso),
      prazo: item.op.data_encerramento ? formatarDataHoraBR(item.op.data_encerramento) : 'Não informado',
      resumo: item.resumo_ia_json?.resumo_executivo || 'Nova oportunidade aderente ao seu perfil.',
      exigencias: item.resumo_ia_json?.exigencias_criticas ?? [],
    });

    const envio = await provider.enviarMensagem(destino, texto);

    const { error: errInsert } = await supabase.from('notificacoes_log').insert({
      tenant_id: item.tenant_id,
      match_id: item.id,
      canal: 'whatsapp',
      provider: envio.provider,
      destino,
      status_envio: envio.ok ? 'enviado' : 'erro',
      erro_detalhe: envio.erro ?? null,
    });

    if (errInsert) {
      console.error(`  ✖ Falha ao registrar log do match ${item.id}: ${errInsert.message}`);
    } else if (envio.ok) {
      totalEnviados++;
      console.log(`  ✔ [${envio.provider}] Alerta enviado para +${destino} (${local} — ${item.score_aderencia}%)`);
    } else {
      console.error(`  ✖ Falha no envio para +${destino}: ${envio.erro}`);
    }

    await sleep(1500);
  }

  console.log(`\n[ALERTAS] Etapa concluída. Total enviados neste ciclo: ${totalEnviados}`);
}

main().catch((err) => {
  console.error('[ALERTAS] Erro fatal:', err);
  process.exit(1);
});