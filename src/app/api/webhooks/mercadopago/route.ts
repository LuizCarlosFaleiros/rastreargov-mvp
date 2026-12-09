import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { buscarAssinaturaMP, buscarPagamentoMP } from '@/lib/payments/mercadopago';
import { aplicarLimiteRadaresAtivos } from '@/lib/planos-limites';

function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Credenciais Supabase ausentes.');
  return createClient(url, key, { auth: { persistSession: false } });
}

function parseExternalReference(ref?: string) {
  if (!ref) return null;
  const [tenantId, planoCodigo = 'REGIONAL', tipo = 'avulso', cicloRaw = '1'] = ref.split('|');
  if (!tenantId) return null;
  const cicloMeses = [1, 3, 6, 12].includes(Number(cicloRaw)) ? Number(cicloRaw) : 1;
  return { tenantId, planoCodigo: planoCodigo.toLowerCase(), tipo, cicloMeses };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const topic = body.type || body.topic || req.nextUrl.searchParams.get('topic');
    const resourceId = String(body.data?.id || req.nextUrl.searchParams.get('id') || '');

    if (!topic || !resourceId) {
      return NextResponse.json({ ok: true, ignored: true });
    }

    const supabase = getSupabaseAdmin();

    // 1. Pagamento avulso (Pix, Boleto ou Cartão — libera 30 dias x cicloMeses)
    if (topic === 'payment') {
      const pagamento = await buscarPagamentoMP(resourceId);
      const ref = parseExternalReference(pagamento.external_reference);
      if (!ref) return NextResponse.json({ ok: true, ignored: 'sem external_reference' });

      const { error: errLog } = await supabase.from('pagamentos_log').upsert(
        {
          tenant_id: ref.tenantId,
          gateway: 'mercadopago',
          gateway_payment_id: String(pagamento.id),
          tipo: `${ref.tipo}_${ref.cicloMeses}m`,
          plano_codigo: ref.planoCodigo,
          valor: pagamento.transaction_amount ?? null,
          status: pagamento.status,
        },
        { onConflict: 'gateway_payment_id' }
      );

      if (errLog) {
        console.error('[MP Webhook] Erro ao gravar pagamentos_log:', errLog.message);
      }

      if (pagamento.status === 'approved') {
        const { data: tenantAtual } = await supabase
          .from('tenants')
          .select('assinatura_valida_ate')
          .eq('id', ref.tenantId)
          .single();

        const base =
          tenantAtual?.assinatura_valida_ate &&
          new Date(tenantAtual.assinatura_valida_ate).getTime() > Date.now()
            ? new Date(tenantAtual.assinatura_valida_ate)
            : new Date();

        base.setDate(base.getDate() + 30 * ref.cicloMeses);

        await supabase
          .from('tenants')
          .update({
            status_assinatura: 'ativa',
            plano: ref.planoCodigo,
            assinatura_valida_ate: base.toISOString(),
          })
          .eq('id', ref.tenantId);

        await aplicarLimiteRadaresAtivos(supabase, ref.tenantId, ref.planoCodigo);
      }

      return NextResponse.json({ ok: true });
    }

    // 2. Assinatura recorrente no cartão (/preapproval)
    if (topic === 'subscription_preapproval' || topic === 'preapproval') {
      const assinatura = await buscarAssinaturaMP(resourceId);
      const ref = parseExternalReference(assinatura.external_reference);
      if (!ref) return NextResponse.json({ ok: true, ignored: 'sem external_reference' });

      let novoStatus: string | null = null;
      if (assinatura.status === 'authorized') novoStatus = 'ativa';
      else if (assinatura.status === 'paused') novoStatus = 'inadimplente';
      else if (assinatura.status === 'cancelled') novoStatus = 'cancelada';

      if (novoStatus) {
        await supabase
          .from('tenants')
          .update({
            status_assinatura: novoStatus,
            plano: ref.planoCodigo,
            gateway_subscription_id: assinatura.id,
            assinatura_valida_ate: null,
          })
          .eq('id', ref.tenantId);

        if (novoStatus === 'ativa') {
          await aplicarLimiteRadaresAtivos(supabase, ref.tenantId, ref.planoCodigo);
        }
      }

      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ ok: true, ignored: topic });
  } catch (err) {
    console.error('[MP Webhook] Erro:', err);
    return NextResponse.json({ error: 'Falha ao processar webhook' }, { status: 500 });
  }
}