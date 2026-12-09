'use server';

import { redirect } from 'next/navigation';
import { requireAuthContext } from '@/lib/supabase/auth';
import { createClient } from '@/lib/supabase/server';
import {
  criarAssinaturaRecorrenteMP,
  criarCheckoutMensalMP,
} from '@/lib/payments/mercadopago';

export async function iniciarCheckoutAction(formData: FormData) {
  const slug = String(formData.get('slug') || '').trim();
  const modalidade = String(formData.get('modalidade') || 'avulso');

  if (!slug) {
    redirect('/assinatura?pagamento=erro&motivo=Plano+nao+informado');
  }

  const auth = await requireAuthContext();
  let checkoutUrl = '';

  try {
    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { data: plano, error } = await supabase
      .from('planos_saas')
      .select('slug, nome, preco_mensal')
      .eq('slug', slug)
      .eq('ativo', true)
      .single();

    if (error || !plano) {
      throw new Error('Plano não encontrado ou inativo no banco.');
    }

    const tenantId = auth.tenantId;
    const email = user?.email || 'cliente@rastreargov.com.br';

    const dadosPlano = {
      codigo: plano.slug,
      nome: plano.nome,
      valorMensal: Number(plano.preco_mensal),
    };

    const resultado =
      modalidade === 'recorrente'
        ? await criarAssinaturaRecorrenteMP({ tenantId, email, plano: dadosPlano })
        : await criarCheckoutMensalMP({ tenantId, email, plano: dadosPlano });

    checkoutUrl = resultado.checkoutUrl;
  } catch (err) {
    const mensagem = err instanceof Error ? err.message : 'Erro desconhecido no checkout';
    console.error('[Checkout MP] Falha ao iniciar pagamento:', mensagem);
    redirect(`/assinatura?pagamento=erro&motivo=${encodeURIComponent(mensagem.slice(0, 220))}`);
  }

  redirect(checkoutUrl);
}