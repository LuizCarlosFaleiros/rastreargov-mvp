'use server';

import { redirect } from 'next/navigation';
import { createClient as createAdminClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';

const CadastroSchema = z.object({
  razaoSocial: z.string().trim().min(2, 'Informe o nome da empresa.').max(140),
  nome: z.string().trim().min(2, 'Informe seu nome completo.').max(120),
  email: z.string().trim().toLowerCase().email('Informe um e-mail válido.'),
  senha: z.string().min(6, 'A senha deve ter pelo menos 6 caracteres.').max(72),
  whatsapp: z.string().trim().optional(),
});

function normalizarTelefoneE164(raw?: string): string | null {
  if (!raw) return null;
  const digitos = raw.replace(/\D/g, '');
  if (!digitos) return null;
  if (digitos.length >= 10 && digitos.length <= 11) return `55${digitos}`;
  if (digitos.length >= 12 && digitos.length <= 15) return digitos;
  return null;
}

export async function cadastrarContaTrialAction(formData: FormData): Promise<void> {
  const parsed = CadastroSchema.safeParse({
    razaoSocial: String(formData.get('razao_social') ?? ''),
    nome: String(formData.get('nome') ?? ''),
    email: String(formData.get('email') ?? ''),
    senha: String(formData.get('senha') ?? ''),
    whatsapp: String(formData.get('whatsapp') ?? ''),
  });

  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message ?? 'Verifique os dados informados.';
    redirect(`/cadastro?erro=${encodeURIComponent(msg)}`);
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    redirect(
      `/cadastro?erro=${encodeURIComponent('Configuração do servidor incompleta. Tente novamente em instantes.')}`
    );
  }

  const admin = createAdminClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { razaoSocial, nome, email, senha, whatsapp } = parsed.data;
  const whatsappDestino = normalizarTelefoneE164(whatsapp);

  let tenantIdCriado: string | null = null;
  let authUserIdCriado: string | null = null;
  let erroCadastro: string | null = null;

  try {
    // 0. Busca dias de teste configurados no painel /admin
    const { data: config } = await admin
      .from('configuracoes_sistema')
      .select('trial_dias_padrao')
      .eq('id', 1)
      .maybeSingle();

    const diasTrial = config?.trial_dias_padrao ?? 7;
    const trialAte = new Date(Date.now() + diasTrial * 24 * 60 * 60 * 1000).toISOString();

    // 1. Cria empresa em modo trial com data de vencimento calculada
    const { data: tenant, error: errTenant } = await admin
      .from('tenants')
      .insert({
        razao_social: razaoSocial,
        nome_fantasia: razaoSocial,
        plano: 'regional',
        status_assinatura: 'trial',
        trial_ate: trialAte,
      })
      .select('id')
      .single();

    if (errTenant || !tenant) {
      throw new Error('Não foi possível criar o cadastro da empresa.');
    }
    tenantIdCriado = tenant.id;

    // 2. Cria usuário no Supabase Auth já confirmado
    const { data: authData, error: errAuth } = await admin.auth.admin.createUser({
      email,
      password: senha,
      email_confirm: true,
      user_metadata: { nome },
    });

    if (errAuth || !authData.user) {
      const jaExiste = errAuth?.message?.toLowerCase().includes('already');
      throw new Error(
        jaExiste
          ? 'Este e-mail já possui uma conta cadastrada. Faça login.'
          : 'Não foi possível criar o usuário de acesso.'
      );
    }
    authUserIdCriado = authData.user.id;

    // 3. Vincula usuário como owner da empresa
    const { error: errUsuario } = await admin.from('usuarios').insert({
      auth_user_id: authUserIdCriado,
      tenant_id: tenantIdCriado,
      nome,
      email,
      role: 'owner',
      ativo: true,
    });

    if (errUsuario) {
      throw new Error('Não foi possível vincular o usuário à empresa.');
    }

    // 4. Se informou WhatsApp, já deixa um perfil inicial pronto para edição
    if (whatsappDestino) {
      await admin.from('perfis_monitoramento').insert({
        tenant_id: tenantIdCriado,
        nome_perfil: 'Radar Principal',
        ativo: false,
        palavras_positivas: ['licitacao'],
        palavras_negativas: [],
        ufs: ['SP'],
        codigos_ibge: [],
        whatsapp_destino: whatsappDestino,
        whatsapp_opt_in: true,
        whatsapp_opt_in_em: new Date().toISOString(),
      });
    }
  } catch (err) {
    erroCadastro = (err as Error).message;

    // Rollback limpo para não deixar registros órfãos
    if (authUserIdCriado) {
      try {
        await admin.auth.admin.deleteUser(authUserIdCriado);
      } catch {}
    }
    if (tenantIdCriado) {
      try {
        await admin.from('tenants').delete().eq('id', tenantIdCriado);
      } catch {}
    }
  }

  if (erroCadastro) {
    redirect(`/cadastro?erro=${encodeURIComponent(erroCadastro)}`);
  }

  // 5. Autentica o novo usuário na sessão SSR e leva para configurar o radar
  const supabase = await createClient();
  const { error: errLogin } = await supabase.auth.signInWithPassword({ email, password: senha });

  if (errLogin) {
    redirect(
      `/login?sucesso=${encodeURIComponent('Conta criada com sucesso! Faça login para começar.')}`
    );
  }

  redirect(
    `/perfis?sucesso=${encodeURIComponent('Conta trial ativada! Configure agora suas palavras-chave.')}`
  );
}