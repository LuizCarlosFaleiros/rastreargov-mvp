import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { CadastroCnpjForm } from '@/components/domain/cadastro-cnpj-form';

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
  const initialCnpj = typeof params.cnpj === 'string' ? params.cnpj : '';
  const initialWhatsapp = typeof params.whatsapp === 'string' ? params.whatsapp : '';

  return (
    <main className="min-h-screen bg-slate-50 flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
        <div className="mb-6">
          <Link href="/" className="text-sm font-semibold text-blue-700 hover:underline">
            ← Voltar para a página inicial
          </Link>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
            Seu radar inteligente de compras públicas
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Informe seu CNPJ para identificarmos sua atividade, liberarmos seu acesso gratuito e filtrarmos licitações compatíveis.
          </p>
        </div>

        {erro && (
          <div className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {erro}
          </div>
        )}

        <CadastroCnpjForm initialCnpj={initialCnpj} initialWhatsapp={initialWhatsapp} />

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