import Link from 'next/link';
import { requireAuthContext } from '@/lib/supabase/auth';
import { createClient } from '@/lib/supabase/server';
import { formatarMoedaBRL } from '@/lib/format';
import { iniciarCheckoutAction } from './actions';

export const dynamic = 'force-dynamic';

export default async function AssinaturaPage({
  searchParams,
}: {
  searchParams: Promise<{ pagamento?: string; motivo?: string }>;
}) {
  const { pagamento, motivo } = await searchParams;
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

        {pagamento === 'sucesso' && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
            <strong>Pagamento recebido!</strong> Assim que o Mercado Pago confirmar a transação, seu acesso será liberado automaticamente em instantes.
          </div>
        )}

        {pagamento === 'pendente' && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
            <strong>Pagamento pendente.</strong> Se você gerou Pix ou Boleto, o acesso será liberado automaticamente assim que o pagamento for compensado.
          </div>
        )}

        {pagamento === 'erro' && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <strong>Não foi possível iniciar o pagamento.</strong>{' '}
            {motivo ? (
              <span className="mt-1 block font-mono text-xs">{motivo}</span>
            ) : (
              'Tente novamente ou entre em contato com o suporte.'
            )}
          </div>
        )}

        <div className="grid gap-6 md:grid-cols-3">
          {(planos ?? []).map((plano) => (
            <div
              key={plano.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <div>
                <h2 className="text-lg font-bold text-slate-900">{plano.nome}</h2>
                <p className="mt-1 text-sm text-slate-600">{plano.descricao}</p>

                <div className="mt-5 flex items-baseline gap-1">
                  <span className="text-3xl font-extrabold text-slate-900">
                    {formatarMoedaBRL(Number(plano.preco_mensal), false)}
                  </span>
                  <span className="text-sm text-slate-500">/mês</span>
                </div>

                <ul className="mt-5 space-y-2 text-sm text-slate-700">
                  <li>• Até {plano.limite_perfis} radares/perfis ativos</li>
                  <li>• Acesso completo a municípios, órgãos e editais</li>
                  <li>• Resumo estratégico com IA e alertas no WhatsApp</li>
                </ul>
              </div>

              <div className="mt-6 space-y-2.5">
                <form action={iniciarCheckoutAction}>
                  <input type="hidden" name="slug" value={plano.slug} />
                  <input type="hidden" name="modalidade" value="avulso" />
                  <button
                    type="submit"
                    className="w-full cursor-pointer rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
                  >
                    Pagar com Pix / Boleto (30 dias)
                  </button>
                </form>

                <form action={iniciarCheckoutAction}>
                  <input type="hidden" name="slug" value={plano.slug} />
                  <input type="hidden" name="modalidade" value="recorrente" />
                  <button
                    type="submit"
                    className="w-full cursor-pointer rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    Ou assinar no cartão (renovação automática)
                  </button>
                </form>
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}