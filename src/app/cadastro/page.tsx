import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { cadastrarContaTrialAction } from '@/actions/cadastro';

interface CadastroPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function CadastroPage({ searchParams }: CadastroPageProps) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect('/dashboard');
  }

  const params = await searchParams;
  const erro = typeof params.erro === 'string' ? params.erro : undefined;

  return (
    <main className="min-h-screen bg-slate-50 flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
        <div className="mb-6">
          <Link href="/" className="text-sm font-semibold text-blue-700 hover:underline">
            ← Voltar para a página inicial
          </Link>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
            Criar conta no RastrearGov
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Comece seu teste gratuito e receba alertas de licitações aderentes ao seu negócio.
          </p>
        </div>

        {erro && (
          <div className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {erro}
          </div>
        )}

        <form action={cadastrarContaTrialAction} className="space-y-4">
          <div>
            <label htmlFor="razao_social" className="block text-sm font-medium text-slate-700">
              Nome da empresa
            </label>
            <input
              id="razao_social"
              name="razao_social"
              type="text"
              required
              placeholder="Ex.: Distribuidora Paulista Ltda"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div>
            <label htmlFor="nome" className="block text-sm font-medium text-slate-700">
              Seu nome
            </label>
            <input
              id="nome"
              name="nome"
              type="text"
              required
              placeholder="Ex.: João Silva"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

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
              placeholder="voce@empresa.com.br"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div>
            <label htmlFor="senha" className="block text-sm font-medium text-slate-700">
              Senha
            </label>
            <input
              id="senha"
              name="senha"
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              placeholder="Mínimo 6 caracteres"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div>
            <label htmlFor="whatsapp" className="block text-sm font-medium text-slate-700">
              WhatsApp com DDD <span className="font-normal text-slate-400">(opcional)</span>
            </label>
            <input
              id="whatsapp"
              name="whatsapp"
              type="tel"
              placeholder="(16) 99999-9999"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <button
            type="submit"
            className="w-full rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-600/40"
          >
            Criar conta grátis
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          Já tem uma conta?{' '}
          <Link href="/login" className="font-semibold text-blue-700 hover:underline">
            Entrar
          </Link>
        </p>
      </div>
    </main>
  );
}