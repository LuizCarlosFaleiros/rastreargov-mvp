import { redirect } from 'next/navigation';
import { LoginScreen } from '@/components/stitch/login-screen';
import type { FeedbackMessage } from '@/components/stitch/types';
import { createClient } from '@/lib/supabase/server';
import { loginComSenhaAction, loginMagicLinkAction } from '@/actions/auth';

interface LoginPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect('/dashboard');
  }

  const params = await searchParams;
  const erro = typeof params.erro === 'string' ? params.erro : undefined;
  const sucesso = typeof params.sucesso === 'string' ? params.sucesso : undefined;

  let feedback: FeedbackMessage | null = null;
  if (erro) {
    feedback = { tone: 'error', message: erro };
  } else if (sucesso) {
    feedback = { tone: 'success', message: sucesso };
  }

  return (
    <LoginScreen
      loginAction={loginComSenhaAction}
      magicLinkAction={loginMagicLinkAction}
      feedback={feedback}
      forgotPasswordHref="/login?erro=Use+o+bot%C3%A3o+de+Link+M%C3%A1gico+abaixo+para+acessar+sem+senha."
      requestAccessHref="mailto:contato@rastreargov.com.br?subject=Acesso%20Piloto%20RastrearGov"
    />
  );
}