import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

import { createClient } from '@supabase/supabase-js';
import {
  resumirOportunidadeComIA,
  type OportunidadeCandidata,
} from './ai-summarizer';

const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? '')
  .trim()
  .replace(/^["']|["']$/g, '');
const SUPABASE_SERVICE_ROLE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? '')
  .trim()
  .replace(/^["']|["']$/g, '');

if (!SUPABASE_URL.startsWith('https://') || !SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error(
    'Secret NEXT_PUBLIC_SUPABASE_URL inválido (deve começar com https://...supabase.co) ou SUPABASE_SERVICE_ROLE_KEY ausente.'
  );
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

const LIMITE_IA_POR_PERFIL = Number(process.env.MAX_IA_PER_RUN || 5);

interface TenantStatus {
  status_assinatura: string;
  trial_ate: string | null;
  razao_social: string;
}

interface PerfilAtivo {
  id: string;
  tenant_id: string;
  nome_perfil: string;
  palavras_positivas: string[];
  palavras_negativas: string[];
  tenants: TenantStatus | TenantStatus[] | null;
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

async function main() {
  console.log('[MATCHING] Buscando perfis ativos...');

  const { data: perfis, error: errPerfis } = await supabase
    .from('perfis_monitoramento')
    .select(
      'id, tenant_id, nome_perfil, palavras_positivas, palavras_negativas, tenants(status_assinatura, trial_ate, razao_social)'
    )
    .eq('ativo', true);

  if (errPerfis) {
    throw new Error(`Erro ao carregar perfis: ${errPerfis.message}`);
  }

  const perfisElegiveis = ((perfis ?? []) as unknown as PerfilAtivo[])
    .map((p) => {
      const tenant = Array.isArray(p.tenants) ? p.tenants[0] ?? null : p.tenants;
      return { ...p, tenant };
    })
    .filter((p) => tenantAcessoAtivo(p.tenant));

  if (perfisElegiveis.length === 0) {
    console.log('[MATCHING] Nenhum perfil ativo com assinatura ou trial válido encontrado.');
    return;
  }

  let totalMatchesGravados = 0;

  for (const perfil of perfisElegiveis) {
    console.log(`\n[MATCHING] Perfil: "${perfil.nome_perfil}" (${perfil.tenant?.razao_social})`);
    const { data: candidatas, error: errRpc } = await supabase.rpc('buscar_oportunidades_candidatas', {
      p_perfil_id: perfil.id,
      p_limite: LIMITE_IA_POR_PERFIL,
    });

    if (errRpc) {
      console.error(`  ✖ Erro no pré-filtro SQL: ${errRpc.message}`);
      continue;
    }

    const lista = (candidatas ?? []) as OportunidadeCandidata[];
    console.log(`  → Pré-filtro SQL encontrou ${lista.length} candidata(s) inédita(s).`);

    for (const op of lista) {
      try {
        const resumo = await resumirOportunidadeComIA(op, {
          palavras_positivas: perfil.palavras_positivas,
          palavras_negativas: perfil.palavras_negativas,
        });

        if (!resumo) continue;

        const { error: errUpsert } = await supabase.from('matches_oportunidades').upsert(
          {
            tenant_id: perfil.tenant_id,
            oportunidade_id: op.id,
            perfil_id: perfil.id,
            resumo_ia_json: resumo,
            score_aderencia: resumo.score_aderencia,
            confianca_extracao: resumo.confianca_extracao,
            status_funil: 'novo',
          },
          { onConflict: 'tenant_id,oportunidade_id' }
        );

        if (errUpsert) {
          console.error(`  ✖ Erro ao gravar match (${op.id}): ${errUpsert.message}`);
        } else {
          totalMatchesGravados++;
          console.log(
            `  ✔ [Score ${resumo.score_aderencia}%] ${op.municipio_nome ?? op.uf} — ${resumo.resumo_executivo}`
          );
        }
      } catch (err) {
        console.error(`  ✖ Falha ao resumir oportunidade ${op.id}:`, (err as Error).message);
      }

      await sleep(700);
    }
  }

  console.log(`\n[MATCHING] Ciclo concluído. Total de matches gravados: ${totalMatchesGravados}`);
}

main().catch((err) => {
  console.error('[MATCHING] Erro fatal:', err);
  process.exit(1);
});