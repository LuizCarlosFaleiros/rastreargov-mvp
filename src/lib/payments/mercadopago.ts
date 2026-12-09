import { createClient as createAdminClient } from '@supabase/supabase-js';

const MP_API_BASE = 'https://api.mercadopago.com';

export type CicloMeses = 1 | 3 | 6 | 12;

export interface PlanoCheckout {
  codigo: string;
  nome: string;
  valorMensal: number;
  cicloMeses: CicloMeses;
  descontoPercentual: number;
}

export function calcularPrecoCiclo(
  valorMensal: number,
  cicloMeses: CicloMeses,
  descontoPercentual: number
): { valorMensalEquivalente: number; valorTotal: number } {
  const fator = Math.max(0, 100 - descontoPercentual) / 100;
  const valorMensalEquivalente = Number((valorMensal * fator).toFixed(2));
  const valorTotal = Number((valorMensalEquivalente * cicloMeses).toFixed(2));
  return { valorMensalEquivalente, valorTotal };
}

async function getAccessToken(): Promise<string> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && serviceKey) {
    try {
      const admin = createAdminClient(supabaseUrl, serviceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data } = await admin
        .from('configuracoes_sistema')
        .select('gateway_ativo, gateway_api_key')
        .eq('id', 1)
        .maybeSingle();

      if (data?.gateway_api_key && String(data.gateway_api_key).trim()) {
        return String(data.gateway_api_key).trim();
      }
    } catch {
      // Segue para fallback de variável de ambiente
    }
  }

  const tokenEnv = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!tokenEnv) {
    throw new Error(
      'Token do Mercado Pago não configurado. Cadastre no painel /admin ou em MERCADOPAGO_ACCESS_TOKEN.'
    );
  }
  return tokenEnv;
}

function getAppUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || 'https://rastreargov-mvp.vercel.app').replace(/\/$/, '');
}

function rotuloCiclo(cicloMeses: CicloMeses): string {
  if (cicloMeses === 3) return 'Trimestral (90 dias)';
  if (cicloMeses === 6) return 'Semestral (180 dias)';
  if (cicloMeses === 12) return 'Anual (365 dias)';
  return 'Mensal (30 dias)';
}

/**
 * Modelo 1: Pagamento avulso via Checkout Pro (Pix, Boleto ou Cartão)
 */
export async function criarCheckoutMensalMP(params: {
  tenantId: string;
  email: string;
  plano: PlanoCheckout;
}): Promise<{ checkoutUrl: string; preferenceId: string }> {
  const { plano } = params;
  const appUrl = getAppUrl();
  const token = await getAccessToken();
  const { valorTotal } = calcularPrecoCiclo(
    plano.valorMensal,
    plano.cicloMeses,
    plano.descontoPercentual
  );

  const res = await fetch(`${MP_API_BASE}/checkout/preferences`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      items: [
        {
          id: `${plano.codigo}_${plano.cicloMeses}m`,
          title: `RastrearGov ${plano.nome} — ${rotuloCiclo(plano.cicloMeses)}`,
          quantity: 1,
          currency_id: 'BRL',
          unit_price: valorTotal,
        },
      ],
      payer: {
        email: params.email,
      },
      external_reference: `${params.tenantId}|${plano.codigo}|avulso|${plano.cicloMeses}`,
      notification_url: `${appUrl}/api/webhooks/mercadopago`,
      back_urls: {
        success: `${appUrl}/assinatura?pagamento=sucesso`,
        pending: `${appUrl}/assinatura?pagamento=pendente`,
        failure: `${appUrl}/assinatura?pagamento=erro`,
      },
      auto_return: 'approved',
    }),
  });

  if (!res.ok) {
    const detalhe = await res.text();
    throw new Error(`Erro ao criar Checkout Pro MP (${res.status}): ${detalhe}`);
  }

  const data = (await res.json()) as { id: string; init_point: string };
  return { checkoutUrl: data.init_point, preferenceId: data.id };
}

/**
 * Modelo 2: Assinatura recorrente automática no cartão (/preapproval)
 */
export async function criarAssinaturaRecorrenteMP(params: {
  tenantId: string;
  email: string;
  plano: PlanoCheckout;
}): Promise<{ checkoutUrl: string; subscriptionId: string }> {
  const { plano } = params;
  const appUrl = getAppUrl();
  const token = await getAccessToken();
  const { valorTotal } = calcularPrecoCiclo(
    plano.valorMensal,
    plano.cicloMeses,
    plano.descontoPercentual
  );

  const res = await fetch(`${MP_API_BASE}/preapproval`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      reason: `RastrearGov ${plano.nome} (${rotuloCiclo(plano.cicloMeses)})`,
      payer_email: params.email,
      external_reference: `${params.tenantId}|${plano.codigo}|recorrente|${plano.cicloMeses}`,
      auto_recurring: {
        frequency: plano.cicloMeses,
        frequency_type: 'months',
        transaction_amount: valorTotal,
        currency_id: 'BRL',
      },
      back_url: `${appUrl}/assinatura?pagamento=sucesso`,
      status: 'pending',
    }),
  });

  if (!res.ok) {
    const detalhe = await res.text();
    throw new Error(`Erro ao criar assinatura MP (${res.status}): ${detalhe}`);
  }

  const data = (await res.json()) as { id: string; init_point: string };
  return { checkoutUrl: data.init_point, subscriptionId: data.id };
}

export async function buscarPagamentoMP(paymentId: string) {
  const token = await getAccessToken();
  const res = await fetch(`${MP_API_BASE}/v1/payments/${paymentId}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Falha ao consultar pagamento ${paymentId} (${res.status})`);
  return res.json() as Promise<{
    id: number;
    status: string;
    transaction_amount: number;
    external_reference?: string;
  }>;
}

export async function buscarAssinaturaMP(preapprovalId: string) {
  const token = await getAccessToken();
  const res = await fetch(`${MP_API_BASE}/preapproval/${preapprovalId}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Falha ao consultar assinatura ${preapprovalId} (${res.status})`);
  return res.json() as Promise<{
    id: string;
    status: string;
    external_reference?: string;
  }>;
}