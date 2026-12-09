import type { SupabaseClient } from '@supabase/supabase-js';

const LIMITE_FALLBACK_POR_PLANO: Record<string, number> = {
  regional: 2,
  pro_nacional: 5,
  corporativo: 15,
};

export async function obterLimitePerfisPlano(
  supabase: SupabaseClient,
  planoSlug: string
): Promise<number> {
  const slugNorm = planoSlug.trim().toLowerCase();
  const { data } = await supabase
    .from('planos_saas')
    .select('limite_perfis')
    .ilike('slug', slugNorm)
    .maybeSingle();

  const limiteBanco = Number(data?.limite_perfis);
  if (Number.isFinite(limiteBanco) && limiteBanco >= 1) {
    return limiteBanco;
  }

  return LIMITE_FALLBACK_POR_PLANO[slugNorm] ?? 2;
}

/**
 * Garante que o tenant não mantenha mais radares ativos do que o limite do plano contratado.
 * Mantém ativos os N radares mais recentes e pausa os excedentes sem apagar configurações.
 */
export async function aplicarLimiteRadaresAtivos(
  supabaseAdmin: SupabaseClient,
  tenantId: string,
  planoSlug: string
): Promise<{ limite: number; pausados: number }> {
  const limite = await obterLimitePerfisPlano(supabaseAdmin, planoSlug);

  const { data: perfisAtivos } = await supabaseAdmin
    .from('perfis_monitoramento')
    .select('id')
    .eq('tenant_id', tenantId)
    .eq('ativo', true)
    .order('atualizado_em', { ascending: false });

  const lista = perfisAtivos ?? [];
  if (lista.length <= limite) {
    return { limite, pausados: 0 };
  }

  const excedentesIds = lista.slice(limite).map((p) => p.id as string);

  await supabaseAdmin
    .from('perfis_monitoramento')
    .update({ ativo: false, atualizado_em: new Date().toISOString() })
    .in('id', excedentesIds)
    .eq('tenant_id', tenantId);

  return { limite, pausados: excedentesIds.length };
}