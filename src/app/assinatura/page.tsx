import Link from 'next/link';
import { requireAuthContext } from '@/lib/supabase/auth';
import { createClient } from '@/lib/supabase/server';
import { formatarMoedaBRL } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function AssinaturaPage() {
  const auth = await requireAuthContext();
  const supabase = await createClient();

  const { data: planos } = await supabase
    .from('planos_saas')
    .select('id, slug, nome, descricao, preco_mensal, limite_perfis')
    .eq('ativo', true)
    .order('ordem', { ascending: true });

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 sm:px-8">
      <div className="mx-auto max-w-5xl space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
              Assinatura • RastrearGov
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">
              Escolha o plano ideal para a {auth.empresa.nomeFantasia || auth.empresa.razaoSocial}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Desbloqueie municípios, órgãos, editais completos e alertas automáticos no WhatsApp.
            </p>
          </div>
          <Link
            href="/dashboard"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            ← Voltar ao Dashboard
          </Link>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {(planos ?? []).map((plano) => {
            const isAtual = auth.empresa.plano === plano.slug && auth.empresa.statusAssinatura === 'ativa';
            return (
              <div
                key={plano.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <div>
                  <h2 className="text-lg font-bold text-slate-900">{plano.nome}</h2>
                  <p className="mt-1 text-sm text-slate-600">{plano.descricao}</p>

                  <div className="mt-5 flex items-baseline gap-1">
                    <span className="text-3xl font-extrabold text-slate-900">
                      {formatarMoedaBRL(Number(plano.preco_mensal))}
                    </span>
                    <span className="text-sm text-slate-500">/mês</span>
                  </div>

                  <ul className="mt-5 space-y-2 text-sm text-slate-700">
                    <li>• Até {plano.limite_perfis} radares/perfis ativos</li>
                    <li>• Acesso completo a municípios, órgãos e editais</li>
                    <li>• Resumo estratégico com IA e alertas no WhatsApp</li>
                  </ul>
                </div>

                <div className="mt-6">
                  {isAtual ? (
                    <span className="block w-full rounded-lg bg-emerald-100 py-2.5 text-center text-sm font-semibold text-emerald-800">
                      Plano atual ativo
                    </span>
                  ) : (
                    <a
                      href={`https://wa.me/5516993438033?text=${encodeURIComponent(
                        `Olá! Quero ativar o plano ${plano.nome} do RastrearGov para a empresa ${auth.empresa.razaoSocial}.`
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      className="block w-full rounded-lg bg-blue-700 py-2.5 text-center text-sm font-semibold text-white hover:bg-blue-800"
                    >
                      Assinar {plano.nome}
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </main>
  );
}