const MP_API_BASE = 'https://api.mercadopago.com';

export interface PlanoCheckout {
  codigo: string;
  nome: string;
  valorMensal: number;
}

function getAccessToken(): string {
  const token = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!token) {
    throw new Error('Variável MERCADOPAGO_ACCESS_TOKEN não configurada.');
  }
  return token;
}

function getAppUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || 'https://rastreargov-mvp.vercel.app').replace(/\/$/, '');
}

/**
 * Modelo 1: Pagamento mensal avulso (30 dias) via Checkout Pro (Pix, Boleto ou Cartão)
 */
export async function criarCheckoutMensalMP(params: {
  tenantId: string;
  email: string;
  plano: PlanoCheckout;
}): Promise<{ checkoutUrl: string; preferenceId: string }> {
  const { plano } = params;
  const appUrl = getAppUrl();

  const res = await fetch(`${MP_API_BASE}/checkout/preferences`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${getAccessToken()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      items: [
        {
          id: plano.codigo,
          title: `RastrearGov ${plano.nome} — Acesso 30 dias`,
          quantity: 1,
          currency_id: 'BRL',
          unit_price: Number(plano.valorMensal),
        },
      ],
      payer: {
        email: params.email,
      },
      external_reference: `${params.tenantId}|${plano.codigo}|avulso`,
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
 * Modelo 2: Assinatura mensal recorrente automática no cartão (/preapproval)
 */
export async function criarAssinaturaRecorrenteMP(params: {
  tenantId: string;
  email: string;
  plano: PlanoCheckout;
}): Promise<{ checkoutUrl: string; subscriptionId: string }> {
  const { plano } = params;
  const appUrl = getAppUrl();

  const res = await fetch(`${MP_API_BASE}/preapproval`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${getAccessToken()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      reason: `RastrearGov ${plano.nome} (Assinatura Mensal)`,
      payer_email: params.email,
      external_reference: `${params.tenantId}|${plano.codigo}|recorrente`,
      auto_recurring: {
        frequency: 1,
        frequency_type: 'months',
        transaction_amount: Number(plano.valorMensal),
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
  const res = await fetch(`${MP_API_BASE}/v1/payments/${paymentId}`, {
    headers: { Authorization: `Bearer ${getAccessToken()}` },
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
  const res = await fetch(`${MP_API_BASE}/preapproval/${preapprovalId}`, {
    headers: { Authorization: `Bearer ${getAccessToken()}` },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Falha ao consultar assinatura ${preapprovalId} (${res.status})`);
  return res.json() as Promise<{
    id: string;
    status: string;
    external_reference?: string;
  }>;
}