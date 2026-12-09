'use server';

import { redirect } from 'next/navigation';
import { createClient as createAdminClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { consultarCnpjBrasilApi, limparCnpj, validarCnpj } from '@/lib/cnpj';

const CadastroSchema = z.object({
  cnpj: z
    .string()
    .transform((v) => limparCnpj(v))
    .refine((v) => validarCnpj(v), 'Informe um CNPJ válido com 14 dígitos.'),
  razaoSocial: z.string().trim().min(2, 'Informe o nome da empresa.').max(140),
  nomeFantasia: z.string().trim().max(140).optional(),
  uf: z.string().trim().toUpperCase().optional(),
  palavrasSugeridas: z.string().trim().max(400).optional(),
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

function parsePalavras(raw?: string): string[] {
  if (!raw) return [];
  return Array.from(
    new Set(
      raw
        .split(/[\n,;]+/)
        .map((p) => p.trim())
        .filter((p) => p.length >= 2)
    )
  ).slice(0, 15);
}

export async function cadastrarContaTrialAction(formData: FormData): Promise<void> {
  const parsed = CadastroSchema.safeParse({
    cnpj: String(formData.get('cnpj') ?? ''),
    razaoSocial: String(formData.get('razao_social') ?? ''),
    nomeFantasia: String(formData.get('nome_fantasia') ?? ''),
    uf: String(formData.get('uf') ?? 'SP'),
    palavrasSugeridas: String(formData.get('palavras_sugeridas') ?? ''),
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

  const {
    cnpj,
    razaoSocial,
    nomeFantasia,
    uf,
    palavrasSugeridas,
    nome,
    email,
    senha,
    whatsapp,
  } = parsed.data;
  const whatsappDestino = normalizarTelefoneE164(whatsapp);

  let tenantIdCriado: string | null = null;
  let authUserIdCriado: string | null = null;
  let erroCadastro: string | null = null;

  try {
    // 0. Trava anti-abuso: impede criar múltiplos testes grátis para o mesmo CNPJ
    const { data: cnpjExistente } = await admin
      .from('tenants')
      .select('id')
      .eq('cnpj', cnpj)
      .maybeSingle();

    if (cnpjExistente) {
      throw new Error(
        'Este CNPJ já possui uma conta cadastrada no RastrearGov. Faça login para acessar.'
      );
    }

    // Enriquece dados via BrasilAPI no servidor (com fallback seguro para o que o usuário digitou)
    const dadosReceita = await consultarCnpjBrasilApi(cnpj);
    const razaoFinal = dadosReceita?.razaoSocial || razaoSocial;
    const fantasiaFinal =
      dadosReceita?.nomeFantasia || (nomeFantasia && nomeFantasia.length > 1 ? nomeFantasia : razaoFinal);
    const ufFinal =
      dadosReceita?.uf || (uf && /^[A-Z]{2}$/.test(uf) ? uf : 'SP');

    const termosEditados = parsePalavras(palavrasSugeridas);
    const palavrasIniciais =
      termosEditados.length > 0
        ? termosEditados
        : (dadosReceita?.palavrasSugeridas ?? []);

    // Busca dias de teste configurados no painel /admin
    const { data: config } = await admin
      .from('configuracoes_sistema')
      .select('trial_dias_padrao')
      .eq('id', 1)
      .maybeSingle();

    const diasTrial = config?.trial_dias_padrao ?? 7;
    const trialAte = new Date(Date.now() + diasTrial * 24 * 60 * 60 * 1000).toISOString();

    // 1. Cria empresa em modo trial vinculada ao CNPJ único
    const { data: tenant, error: errTenant } = await admin
      .from('tenants')
      .insert({
        cnpj,
        razao_social: razaoFinal,
        nome_fantasia: fantasiaFinal,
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

    // 2. Cria usuário no Supabase Auth com acesso imediato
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

    // 4. Cria o radar inicial já preenchido com UF da empresa e sugestões do CNAE
    await admin.from('perfis_monitoramento').insert({
      tenant_id: tenantIdCriado,
      nome_perfil: 'Radar Principal',
      ativo: palavrasIniciais.length > 0,
      palavras_positivas: palavrasIniciais.length > 0 ? palavrasIniciais : ['licitacao'],
      palavras_negativas: [],
      ufs: [ufFinal],
      codigos_ibge: [],
      whatsapp_destino: whatsappDestino,
      whatsapp_opt_in: Boolean(whatsappDestino),
      whatsapp_opt_in_em: whatsappDestino ? new Date().toISOString() : null,
    });
  } catch (err) {
    erroCadastro = (err as Error).message;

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

  // 5. Autentica na sessão SSR e leva direto para revisar o radar inicial
  const supabase = await createClient();
  const { error: errLogin } = await supabase.auth.signInWithPassword({ email, password: senha });
  if (errLogin) {
    redirect(
      `/login?sucesso=${encodeURIComponent('Conta criada com sucesso! Faça login para começar.')}`
    );
  }

  redirect(
    `/perfis?sucesso=${encodeURIComponent('Teste gratuito ativado! Revise as sugestões abaixo e salve seu radar.')}`
  );
}