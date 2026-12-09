import Link from 'next/link';
import { BrandMark } from '@/components/stitch/brand-mark';
import { solicitarRecuperacaoSenhaAction } from '@/actions/auth';

interface EsqueciSenhaPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function EsqueciSenhaPage({ searchParams }: EsqueciSenhaPageProps) {
  const params = await searchParams;
  const erro = typeof params.erro === 'string' ? params.erro : undefined;
  const sucesso = typeof params.sucesso === 'string' ? params.sucesso : undefined;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-700 text-white">
            <BrandMark className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">RastrearGov</p>
            <p className="text-xs text-slate-500">Recuperação de acesso</p>
          </div>
        </div>

        <div>
          <h1 className="text-xl font-bold text-slate-900">Redefinir sua senha</h1>
          <p className="mt-1 text-sm text-slate-600">
            Informe o e-mail cadastrado na sua conta. Enviaremos um link seguro para você criar uma nova senha.
          </p>
        </div>

        {erro ? (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {erro}
          </div>
        ) : null}

        {sucesso ? (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {sucesso}
          </div>
        ) : null}

        <form action={solicitarRecuperacaoSenhaAction} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-slate-700">
              E-mail corporativo
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="nome@empresa.com.br"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <button
            type="submit"
            className="w-full cursor-pointer rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800"
          >
            Enviar link para nova senha
          </button>
        </form>

        <div className="border-t border-slate-100 pt-4 text-center text-xs text-slate-600">
          Lembrou sua senha?{' '}
          <Link href="/login" className="font-semibold text-blue-700 hover:underline">
            Voltar para o login
          </Link>
        </div>
      </div>
    </main>
  );
}