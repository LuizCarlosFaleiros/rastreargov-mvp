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

const MagicLinkSchema = z.object({
  email: z.string().trim().email('Informe um e-mail válido para receber o link mágico.'),
});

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
  const parsed = MagicLinkSchema.safeParse({
    email: formData.get('email'),
  });

  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message ?? 'Informe um e-mail válido.';
    redirect(`/login?erro=${encodeURIComponent(msg)}`);
  }

  const headerList = await headers();
  const origin =
    headerList.get('origin') ||
    process.env.NEXT_PUBLIC_APP_URL ||
    'http://localhost:3000';

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data.email,
    options: {
      emailRedirectTo: `${origin}/auth/callback?next=/dashboard`,
    },
  });

  if (error) {
    redirect(`/login?erro=${encodeURIComponent('Não foi possível enviar o link agora. Tente novamente.')}`);
  }

  redirect(`/login?sucesso=${encodeURIComponent('Link mágico enviado! Verifique sua caixa de entrada.')}`);
}

export async function logoutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath('/', 'layout');
  redirect('/');
}