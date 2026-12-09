'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient as createAdminClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { requireAuthContext } from '@/lib/supabase/auth';
import { createClient } from '@/lib/supabase/server';
import {
  criarAssinaturaRecorrenteMP,
  criarCheckoutMensalMP,
  type CicloMeses,
} from '@/lib/payments/mercadopago';

function normalizarCiclo(raw: unknown): CicloMeses {
  const n = Number(raw);
  if (n === 3 || n === 6 || n === 12) return n;
  return 1;
}

export async function iniciarCheckoutAction(formData: FormData) {
  const slug = String(formData.get('slug') || '').trim();
  const modalidade = String(formData.get('modalidade') || 'avulso');
  const cicloMeses = normalizarCiclo(formData.get('ciclo_meses'));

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

    const [{ data: plano, error }, { data: config }] = await Promise.all([
      supabase
        .from('planos_saas')
        .select('slug, nome, preco_mensal')
        .eq('slug', slug)
        .eq('ativo', true)
        .single(),
      supabase
        .from('configuracoes_sistema')
        .select('desconto_trimestral, desconto_semestral, desconto_anual')
        .eq('id', 1)
        .maybeSingle(),
    ]);

    if (error || !plano) {
      throw new Error('Plano não encontrado ou inativo no banco.');
    }

    let descontoPercentual = 0;
    if (cicloMeses === 3) descontoPercentual = Number(config?.desconto_trimestral ?? 10);
    if (cicloMeses === 6) descontoPercentual = Number(config?.desconto_semestral ?? 15);
    if (cicloMeses === 12) descontoPercentual = Number(config?.desconto_anual ?? 25);

    const tenantId = auth.tenantId;
    const email = user?.email || 'cliente@rastreargov.com.br';

    const dadosPlano = {
      codigo: plano.slug,
      nome: plano.nome,
      valorMensal: Number(plano.preco_mensal),
      cicloMeses,
      descontoPercentual,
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

const EmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email('Informe um endereço de e-mail válido.');

export async function alterarEmailContaAction(formData: FormData) {
  const parsed = EmailSchema.safeParse(formData.get('novo_email'));
  if (!parsed.success) {
    redirect(`/assinatura?email_erro=${encodeURIComponent(parsed.error.issues[0]?.message ?? 'E-mail inválido.')}`);
  }

  const novoEmail = parsed.data;
  const auth = await requireAuthContext();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    redirect(`/assinatura?email_erro=${encodeURIComponent('Configuração do servidor incompleta.')}`);
  }

  const admin = createAdminClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { error: errAuth } = await admin.auth.admin.updateUserById(user.id, {
    email: novoEmail,
    email_confirm: true,
  });

  if (errAuth) {
    redirect(
      `/assinatura?email_erro=${encodeURIComponent('Não foi possível atualizar o e-mail. Verifique se já não está em uso.')}`
    );
  }

  await admin
    .from('usuarios')
    .update({ email: novoEmail })
    .eq('auth_user_id', user.id)
    .eq('tenant_id', auth.tenantId);

  revalidatePath('/assinatura');
  redirect(`/assinatura?email_ok=${encodeURIComponent('E-mail atualizado com sucesso!')}`);
}