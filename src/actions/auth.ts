'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';

const LoginPasswordSchema = z.object({
  email: z.string().trim().email('Informe um e-mail corporativo válido.'),
  password: z.string().min(6, 'A senha deve ter pelo menos 6 caracteres.'),
});

const EmailOnlySchema = z.object({
  email: z.string().trim().email('Informe um e-mail válido.'),
});

const ResetPasswordSchema = z
  .object({
    password: z.string().min(6, 'A nova senha deve ter pelo menos 6 caracteres.'),
    confirmPassword: z.string().min(6, 'Confirme a nova senha.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'As duas senhas digitadas não coincidem.',
    path: ['confirmPassword'],
  });

async function getAppOrigin(): Promise<string> {
  const headerList = await headers();
  const origin = headerList.get('origin');
  if (origin) return origin.replace(/\/$/, '');

  const host = headerList.get('x-forwarded-host') || headerList.get('host');
  const proto = headerList.get('x-forwarded-proto') || 'https';
  if (host) return `${proto}://${host}`;

  return (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/$/, '');
}

function traduzirErroEnvioEmail(error: { message?: string; status?: number }, padrao: string): string {
  const raw = (error.message || '').toLowerCase();
  if (raw.includes('rate limit') || raw.includes('too many') || error.status === 429) {
    return 'Limite temporário de envio atingido (o servidor gratuito do Supabase permite até 2 e-mails por hora). Aguarde alguns minutos e tente novamente.';
  }
  if (raw.includes('redirect')) {
    return 'URL de retorno não autorizada no Supabase (verifique Redirect URLs em Authentication).';
  }
  return padrao;
}

export async function loginComSenhaAction(formData: FormData): Promise<void> {
  const parsed = LoginPasswordSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  });

  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message ?? 'Credenciais inválidas.';
    redirect(`/login?erro=${encodeURIComponent(msg)}`);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    redirect(`/login?erro=${encodeURIComponent('E-mail ou senha incorretos.')}`);
  }

  redirect('/dashboard');
}

export async function loginMagicLinkAction(formData: FormData): Promise<void> {
  const parsed = EmailOnlySchema.safeParse({
    email: formData.get('email'),
  });

  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message ?? 'Informe um e-mail válido.';
    redirect(`/login?erro=${encodeURIComponent(msg)}`);
  }

  const origin = await getAppOrigin();
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data.email,
    options: {
      emailRedirectTo: `${origin}/auth/callback?next=/dashboard`,
    },
  });

  if (error) {
    const msg = traduzirErroEnvioEmail(
      error,
      'Não foi possível enviar o link agora. Tente novamente em instantes.'
    );
    redirect(`/login?erro=${encodeURIComponent(msg)}`);
  }

  redirect(`/login?sucesso=${encodeURIComponent('Link de acesso enviado! Verifique sua caixa de entrada.')}`);
}

export async function solicitarRecuperacaoSenhaAction(formData: FormData): Promise<void> {
  const parsed = EmailOnlySchema.safeParse({
    email: formData.get('email'),
  });

  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message ?? 'Informe um e-mail válido.';
    redirect(`/esqueci-senha?erro=${encodeURIComponent(msg)}`);
  }

  const origin = await getAppOrigin();
  const supabase = await createClient();

  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${origin}/auth/callback?next=/redefinir-senha`,
  });

  if (error) {
    const msg = traduzirErroEnvioEmail(
      error,
      'Não foi possível enviar o e-mail de recuperação agora. Tente novamente em instantes.'
    );
    redirect(`/esqueci-senha?erro=${encodeURIComponent(msg)}`);
  }

  redirect(
    `/esqueci-senha?sucesso=${encodeURIComponent('Enviamos um link de recuperação para o seu e-mail. Abra a mensagem e clique no link para cadastrar sua nova senha.')}`
  );
}

export async function redefinirSenhaAction(formData: FormData): Promise<void> {
  const parsed = ResetPasswordSchema.safeParse({
    password: formData.get('password'),
    confirmPassword: formData.get('confirm_password'),
  });

  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message ?? 'Verifique a nova senha.';
    redirect(`/redefinir-senha?erro=${encodeURIComponent(msg)}`);
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(
      `/esqueci-senha?erro=${encodeURIComponent('Seu link de recuperação expirou ou é inválido. Solicite um novo link.')}`
    );
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    const msgErro = error.message.toLowerCase().includes('different')
      ? 'A nova senha precisa ser diferente da senha anterior.'
      : 'Não foi possível salvar a nova senha. Tente novamente.';
    redirect(`/redefinir-senha?erro=${encodeURIComponent(msgErro)}`);
  }

  revalidatePath('/', 'layout');
  redirect(`/dashboard?sucesso=${encodeURIComponent('Sua senha foi redefinida com sucesso!')}`);
}

export async function logoutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath('/', 'layout');
  redirect('/');
}