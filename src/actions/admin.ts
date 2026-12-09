'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient as createAdminClient } from '@supabase/supabase-js';
import { requireSuperAdminContext } from '@/lib/supabase/auth';
import { aplicarLimiteRadaresAtivos } from '@/lib/planos-limites';

function getAdminSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error('Variáveis do Supabase ausentes no servidor.');
  }
  return createAdminClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function clampDesconto(valor: unknown, fallback: number): number {
  const n = Number(valor);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(80, Math.max(0, Math.round(n)));
}

function adminRedirect(tab: string, params: Record<string, string>): never {
  const qs = new URLSearchParams({ tab, ...params });
  redirect(`/admin?${qs.toString()}`);
}

export async function salvarConfiguracoesSistemaAction(formData: FormData): Promise<void> {
  await requireSuperAdminContext();
  const admin = getAdminSupabase();
  const tab = String(formData.get('tab') ?? 'config');

  const trialDias = Math.min(90, Math.max(0, Number(formData.get('trial_dias_padrao') ?? 7)));
  const gatewayAtivo = String(formData.get('gateway_ativo') ?? 'nenhum').trim();
  const gatewayAmbiente =
    String(formData.get('gateway_ambiente') ?? 'sandbox') === 'producao' ? 'producao' : 'sandbox';
  const gatewayApiKey = String(formData.get('gateway_api_key') ?? '').trim();
  const gatewayPublicKey = String(formData.get('gateway_public_key') ?? '').trim();
  const gatewayWebhookSecret = String(formData.get('gateway_webhook_secret') ?? '').trim();

  const descontoTrimestral = clampDesconto(formData.get('desconto_trimestral'), 10);
  const descontoSemestral = clampDesconto(formData.get('desconto_semestral'), 15);
  const descontoAnual = clampDesconto(formData.get('desconto_anual'), 25);

  const payload: Record<string, unknown> = {
    trial_dias_padrao: Number.isFinite(trialDias) ? trialDias : 7,
    gateway_ativo: gatewayAtivo || 'nenhum',
    gateway_ambiente: gatewayAmbiente,
    desconto_trimestral: descontoTrimestral,
    desconto_semestral: descontoSemestral,
    desconto_anual: descontoAnual,
    atualizado_em: new Date().toISOString(),
  };

  if (gatewayApiKey) payload.gateway_api_key = gatewayApiKey;
  if (gatewayPublicKey) payload.gateway_public_key = gatewayPublicKey;
  if (gatewayWebhookSecret) payload.gateway_webhook_secret = gatewayWebhookSecret;

  const { error } = await admin.from('configuracoes_sistema').update(payload).eq('id', 1);

  if (error) {
    adminRedirect(tab, { erro: 'Erro ao salvar configurações do sistema.' });
  }

  revalidatePath('/admin');
  revalidatePath('/assinatura');
  adminRedirect(tab, { sucesso: 'Configurações salvas com sucesso!' });
}

export async function salvarPlanoSaasAction(formData: FormData): Promise<void> {
  await requireSuperAdminContext();
  const admin = getAdminSupabase();
  const tab = String(formData.get('tab') ?? 'planos');

  const id = String(formData.get('id') ?? '').trim();
  const nome = String(formData.get('nome') ?? '').trim();
  const descricao = String(formData.get('descricao') ?? '').trim();
  const precoRaw = String(formData.get('preco_mensal') ?? '0').replace(',', '.');
  const precoMensal = Number(precoRaw);
  const limitePerfis = Math.max(1, Number(formData.get('limite_perfis') ?? 1));
  const ativo = formData.get('ativo') === 'on';

  if (!id || !nome || !Number.isFinite(precoMensal) || precoMensal < 0) {
    adminRedirect(tab, { erro: 'Verifique os dados do plano.' });
  }

  const { error } = await admin
    .from('planos_saas')
    .update({
      nome,
      descricao,
      preco_mensal: precoMensal,
      limite_perfis: Number.isFinite(limitePerfis) ? limitePerfis : 1,
      ativo,
      atualizado_em: new Date().toISOString(),
    })
    .eq('id', id);

  if (error) {
    adminRedirect(tab, { erro: 'Erro ao atualizar plano.' });
  }

  revalidatePath('/admin');
  revalidatePath('/assinatura');
  revalidatePath('/');
  adminRedirect(tab, { sucesso: `Plano "${nome}" atualizado!` });
}

export async function atualizarStatusTenantAction(formData: FormData): Promise<void> {
  await requireSuperAdminContext();
  const admin = getAdminSupabase();
  const tab = String(formData.get('tab') ?? 'clientes');

  const tenantId = String(formData.get('tenant_id') ?? '').trim();
  const acao = String(formData.get('acao') ?? '').trim();

  if (!tenantId) {
    adminRedirect(tab, { erro: 'Cliente inválido.' });
  }

  let updatePayload: Record<string, unknown> = {};

  if (acao === 'ativar') {
    const validade = new Date();
    validade.setDate(validade.getDate() + 30);
    updatePayload = {
      status_assinatura: 'ativa',
      assinatura_valida_ate: validade.toISOString(),
    };
  } else if (acao === 'bloquear') {
    updatePayload = { status_assinatura: 'inadimplente' };
  } else if (acao === 'estender_7d') {
    const novaData = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    updatePayload = { status_assinatura: 'trial', trial_ate: novaData };
  } else {
    adminRedirect(tab, { erro: 'Ação inválida.' });
  }

  const { data: tenantAtualizado, error } = await admin
    .from('tenants')
    .update(updatePayload)
    .eq('id', tenantId)
    .select('plano')
    .single();

  if (error) {
    adminRedirect(tab, { erro: 'Erro ao atualizar cliente.' });
  }

  let msgExtra = '';
  if (acao === 'ativar' && tenantAtualizado?.plano) {
    const { pausados, limite } = await aplicarLimiteRadaresAtivos(
      admin,
      tenantId,
      tenantAtualizado.plano
    );
    if (pausados > 0) {
      msgExtra = ` (${pausados} radar(es) excedente(s) pausado(s) para respeitar o limite de ${limite} do plano.)`;
    }
  }

  revalidatePath('/admin');
  revalidatePath('/perfis');
  adminRedirect(tab, { sucesso: `Status do cliente atualizado!${msgExtra}` });
}

export async function excluirLeadConsultaAction(formData: FormData): Promise<void> {
  await requireSuperAdminContext();
  const admin = getAdminSupabase();
  const tab = String(formData.get('tab') ?? 'leads');

  const leadId = String(formData.get('lead_id') ?? '').trim();
  if (!leadId) {
    adminRedirect(tab, { erro: 'Lead inválido.' });
  }

  await admin.from('leads_consulta').delete().eq('id', leadId);
  revalidatePath('/admin');
  adminRedirect(tab, { sucesso: 'Lead removido da lista.' });
}