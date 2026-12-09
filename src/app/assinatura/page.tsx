import Link from 'next/link';
import { requireAuthContext } from '@/lib/supabase/auth';
import { createClient } from '@/lib/supabase/server';
import { formatarMoedaBRL } from '@/lib/format';
import { calcularPrecoCiclo, type CicloMeses } from '@/lib/payments/mercadopago';
import { alterarEmailContaAction, iniciarCheckoutAction } from './actions';

export const dynamic = 'force-dynamic';

function parseCiclo(raw?: string): CicloMeses {
  const n = Number(raw);
  if (n === 3 || n === 6 || n === 12) return n;
  return 1;
}

export default async function AssinaturaPage({
  searchParams,
}: {
  searchParams: Promise<{
    pagamento?: string;
    motivo?: string;
    ciclo?: string;
    email_ok?: string;
    email_erro?: string;
  }>;
}) {
  const { pagamento, motivo, ciclo, email_ok, email_erro } = await searchParams;
  const cicloSelecionado = parseCiclo(ciclo);

  const auth = await requireAuthContext();
  const supabase = await createClient();

  const [
    {
      data: { user },
    },
    { data: planos },
    { data: config },
  ] = await Promise.all([
    supabase.auth.getUser(),
    supabase
      .from('planos_saas')
      .select('id, slug, nome, descricao, preco_mensal, limite_perfis')
      .eq('ativo', true)
      .order('ordem', { ascending: true }),
    supabase
      .from('configuracoes_sistema')
      .select('desconto_trimestral, desconto_semestral, desconto_anual')
      .eq('id', 1)
      .maybeSingle(),
  ]);

  const descontos: Record<CicloMeses, number> = {
    1: 0,
    3: Number(config?.desconto_trimestral ?? 10),
    6: Number(config?.desconto_semestral ?? 15),
    12: Number(config?.desconto_anual ?? 25),
  };

  const descontoAtual = descontos[cicloSelecionado];

  const opcoesCiclo: Array<{ meses: CicloMeses; label: string; badge?: string }> = [
    { meses: 1, label: 'Mensal' },
    {
      meses: 3,
      label: 'Trimestral',
      badge: descontos[3] > 0 ? `-${descontos[3]}%` : undefined,
    },
    {
      meses: 6,
      label: 'Semestral',
      badge: descontos[6] > 0 ? `-${descontos[6]}%` : undefined,
    },
    {
      meses: 12,
      label: 'Anual',
      badge: descontos[12] > 0 ? `-${descontos[12]}%` : undefined,
    },
  ];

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

        {/* Seletor de Ciclo (Mensal / Trimestral / Semestral / Anual) */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-sm font-medium text-slate-700">
            Período de cobrança:
          </div>
          <div className="flex flex-wrap gap-2">
            {opcoesCiclo.map((op) => {
              const ativo = cicloSelecionado === op.meses;
              return (
                <Link
                  key={op.meses}
                  href={`/assinatura?ciclo=${op.meses}`}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                    ativo
                      ? 'bg-blue-700 text-white shadow-sm'
                      : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span>{op.label}</span>
                  {op.badge ? (
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs ${
                        ativo ? 'bg-blue-500 text-white' : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {op.badge}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </div>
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
          {(planos ?? []).map((plano) => {
            const { valorMensalEquivalente, valorTotal } = calcularPrecoCiclo(
              Number(plano.preco_mensal),
              cicloSelecionado,
              descontoAtual
            );
            const isCorporativo = String(plano.slug).toUpperCase().includes('CORP');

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
                      {formatarMoedaBRL(valorMensalEquivalente, false)}
                    </span>
                    <span className="text-sm text-slate-500">/mês</span>
                  </div>

                  {cicloSelecionado > 1 ? (
                    <p className="mt-1 text-xs font-medium text-emerald-700">
                      Total de {formatarMoedaBRL(valorTotal, false)} a cada {cicloSelecionado} meses ({descontoAtual}% OFF)
                    </p>
                  ) : null}

                  <ul className="mt-5 space-y-2 text-sm text-slate-700">
                    <li>• Até {plano.limite_perfis} radares/perfis ativos</li>
                    <li>
                      • {isCorporativo ? 'Múltiplos CNPJs permitidos' : '1 CNPJ vinculado por conta'}
                    </li>
                    <li>• Acesso completo a municípios, órgãos e editais</li>
                    <li>• Resumo estratégico com IA e alertas no WhatsApp</li>
                  </ul>
                </div>

                <div className="mt-6 space-y-2.5">
                  <form action={iniciarCheckoutAction}>
                    <input type="hidden" name="slug" value={plano.slug} />
                    <input type="hidden" name="modalidade" value="avulso" />
                    <input type="hidden" name="ciclo_meses" value={cicloSelecionado} />
                    <button
                      type="submit"
                      className="w-full cursor-pointer rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
                    >
                      Pagar com Pix / Boleto ({cicloSelecionado * 30} dias)
                    </button>
                  </form>

                  <form action={iniciarCheckoutAction}>
                    <input type="hidden" name="slug" value={plano.slug} />
                    <input type="hidden" name="modalidade" value="recorrente" />
                    <input type="hidden" name="ciclo_meses" value={cicloSelecionado} />
                    <button
                      type="submit"
                      className="w-full cursor-pointer rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                      Ou assinar no cartão (renovação automática)
                    </button>
                  </form>
                </div>
              </div>
            );
          })}
        </div>

        {/* Troca de E-mail de Acesso e Pagamento + Sugestão Leve de Indicação */}
        <div className="grid gap-6 md:grid-cols-2">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-base font-bold text-slate-900">
              E-mail de acesso e pagamento
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              Para assinatura recorrente no cartão, utilize um e-mail real válido (preferencialmente o mesmo da sua conta Mercado Pago).
            </p>

            {email_ok ? (
              <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                {email_ok}
              </div>
            ) : null}
            {email_erro ? (
              <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {email_erro}
              </div>
            ) : null}

            <form action={alterarEmailContaAction} className="mt-4 flex flex-col gap-2 sm:flex-row">
              <input
                name="novo_email"
                type="email"
                required
                defaultValue={user?.email ?? ''}
                placeholder="seuemail@empresa.com.br"
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Atualizar e-mail
              </button>
            </form>
          </section>

          <section className="rounded-2xl border border-blue-100 bg-blue-50/70 p-6">
            <h3 className="text-base font-bold text-slate-900">
              Conhece outra empresa que vende para o governo?
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Compartilhe o <strong>RastrearGov</strong> com fornecedores e parceiros comerciais. Eles podem testar grátis e descobrir oportunidades abertas no PNCP em segundos.
            </p>
            <div className="mt-4 rounded-lg border border-blue-200 bg-white px-3 py-2 font-mono text-xs text-slate-700 select-all">
              https://rastreargov-mvp.vercel.app/cadastro
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}