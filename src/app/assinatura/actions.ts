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
    redirect('/assinatura?pagamento=erro');
  }

  const auth = await requireAuthContext();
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
    redirect('/assinatura?pagamento=erro');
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

  redirect(resultado.checkoutUrl);
}