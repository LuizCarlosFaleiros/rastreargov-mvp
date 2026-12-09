import Link from 'next/link';
import { redirect } from 'next/navigation';
import { BrandMark } from '@/components/stitch/brand-mark';
import { createClient } from '@/lib/supabase/server';
import { redefinirSenhaAction } from '@/actions/auth';

interface RedefinirSenhaPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function RedefinirSenhaPage({ searchParams }: RedefinirSenhaPageProps) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(
      `/esqueci-senha?erro=${encodeURIComponent('Link de recuperação inválido ou expirado. Solicite um novo e-mail.')}`
    );
  }

  const params = await searchParams;
  const erro = typeof params.erro === 'string' ? params.erro : undefined;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-700 text-white">
            <BrandMark className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">RastrearGov</p>
            <p className="text-xs text-slate-500">Nova senha de acesso</p>
          </div>
        </div>

        <div>
          <h1 className="text-xl font-bold text-slate-900">Crie sua nova senha</h1>
          <p className="mt-1 text-sm text-slate-600">
            Conta: <strong className="font-medium text-slate-800">{user.email}</strong>
          </p>
        </div>

        {erro ? (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {erro}
          </div>
        ) : null}

        <form action={redefinirSenhaAction} className="space-y-4">
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-slate-700">
              Nova senha (mínimo 6 caracteres)
            </label>
            <input
              id="password"
              name="password"
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              placeholder="••••••••"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div>
            <label htmlFor="confirm_password" className="block text-sm font-medium text-slate-700">
              Confirmar nova senha
            </label>
            <input
              id="confirm_password"
              name="confirm_password"
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              placeholder="••••••••"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <button
            type="submit"
            className="w-full cursor-pointer rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800"
          >
            Salvar nova senha e entrar
          </button>
        </form>

        <div className="border-t border-slate-100 pt-4 text-center text-xs text-slate-600">
          <Link href="/dashboard" className="font-semibold text-slate-700 hover:underline">
            Cancelar e ir para o painel
          </Link>
        </div>
      </div>
    </main>
  );
}