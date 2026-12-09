import Link from 'next/link';
import { createClient as createAdminClient } from '@supabase/supabase-js';
import { requireSuperAdminContext } from '@/lib/supabase/auth';
import {
  atualizarStatusTenantAction,
  excluirLeadConsultaAction,
  salvarConfiguracoesSistemaAction,
  salvarPlanoSaasAction,
} from '@/actions/admin';
import { formatarDataHoraBR, formatarMoedaBRL } from '@/lib/format';
import { formatarCnpj } from '@/lib/cnpj';

export const dynamic = 'force-dynamic';

interface AdminPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function formatarWhatsAppExibicao(e164: string): string {
  const local = e164.startsWith('55') && e164.length >= 12 ? e164.slice(2) : e164;
  if (local.length === 11) {
    return `(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`;
  }
  if (local.length === 10) {
    return `(${local.slice(0, 2)}) ${local.slice(2, 6)}-${local.slice(6)}`;
  }
  return e164;
}

export default async function AdminPage({ searchParams }: AdminPageProps) {
  await requireSuperAdminContext();
  const params = await searchParams;
  const erro = typeof params.erro === 'string' ? params.erro : undefined;
  const sucesso = typeof params.sucesso === 'string' ? params.sucesso : undefined;

  const admin = createAdminClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );

  const [{ data: config }, { data: planos }, { data: tenants }, { data: leads }] =
    await Promise.all([
      admin.from('configuracoes_sistema').select('*').eq('id', 1).maybeSingle(),
      admin.from('planos_saas').select('*').order('ordem', { ascending: true }),
      admin
        .from('tenants')
        .select('id, cnpj, razao_social, nome_fantasia, plano, status_assinatura, trial_ate, criado_em')
        .order('criado_em', { ascending: false })
        .limit(50),
      admin
        .from('leads_consulta')
        .select('*')
        .order('atualizado_em', { ascending: false })
        .limit(50),
    ]);

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
              Super Admin • RastrearGov
            </p>
            <h1 className="text-2xl font-bold text-slate-900">
              Configurações, Planos, Leads e Clientes
            </h1>
          </div>
          <Link
            href="/dashboard"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            ← Voltar ao Dashboard
          </Link>
        </header>

        {erro && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {erro}
          </div>
        )}
        {sucesso && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {sucesso}
          </div>
        )}

        {/* 1. Leads da Consulta Gratuita (Home) */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Leads da Consulta Gratuita (Página Inicial)
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Empresas que consultaram CNPJ e WhatsApp na Home. Aborde rapidamente quem ainda não ativou o teste.
              </p>
            </div>
            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
              {(leads ?? []).length} registros recentes
            </span>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2 pr-4">Empresa / CNPJ</th>
                  <th className="py-2 pr-4">Atividade (CNAE)</th>
                  <th className="py-2 pr-4">Editais</th>
                  <th className="py-2 pr-4">WhatsApp</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">Consulta em</th>
                  <th className="py-2 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(leads ?? []).length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-sm text-slate-500">
                      Nenhuma consulta gratuita registrada ainda.
                    </td>
                  </tr>
                ) : (
                  (leads ?? []).map((lead) => {
                    const nomeEmpresa = lead.nome_fantasia || lead.razao_social || 'Empresa';
                    const textoMsg = encodeURIComponent(
                      `Olá! Vi que você consultou o CNPJ da *${nomeEmpresa}* no RastrearGov e encontramos *${lead.total_encontrado} licitações* abertas para o seu segmento. Quer que eu te ajude a ativar os alertas no WhatsApp?`
                    );
                    const linkWhatsApp = `https://wa.me/${lead.whatsapp}?text=${textoMsg}`;

                    return (
                      <tr key={lead.id}>
                        <td className="py-3 pr-4">
                          <div className="font-medium text-slate-900">{nomeEmpresa}</div>
                          <div className="font-mono text-xs text-slate-500">
                            {formatarCnpj(lead.cnpj)} {lead.uf ? `• ${lead.uf}` : ''}
                          </div>
                        </td>
                        <td className="max-w-xs py-3 pr-4 text-xs text-slate-600">
                          <span className="line-clamp-2">{lead.cnae_principal || '—'}</span>
                        </td>
                        <td className="py-3 pr-4 font-semibold text-slate-800">
                          {lead.total_encontrado}
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs text-slate-700">
                          {formatarWhatsAppExibicao(lead.whatsapp)}
                        </td>
                        <td className="py-3 pr-4">
                          {lead.convertido ? (
                            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                              Conta criada
                            </span>
                          ) : (
                            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                              Lead quente
                            </span>
                          )}
                        </td>
                        <td className="py-3 pr-4 text-xs text-slate-600">
                          {formatarDataHoraBR(lead.atualizado_em)}
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <a
                              href={linkWhatsApp}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="rounded bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                            >
                              WhatsApp
                            </a>
                            <form action={excluirLeadConsultaAction}>
                              <input type="hidden" name="lead_id" value={lead.id} />
                              <button
                                type="submit"
                                className="rounded border border-slate-300 px-2 py-1 text-xs text-slate-600 hover:bg-slate-100"
                              >
                                Remover
                              </button>
                            </form>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* 2. Período de Testes e Gateway de Pagamento */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">
            Período de Testes (Trial), Descontos & Gateway de Pagamento
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Defina os dias grátis, os descontos para pacotes maiores e as credenciais do gateway.
          </p>

          <form action={salvarConfiguracoesSistemaAction} className="mt-5 grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Dias de teste grátis (padrão)
              </label>
              <input
                name="trial_dias_padrao"
                type="number"
                min={0}
                max={90}
                defaultValue={config?.trial_dias_padrao ?? 7}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">Gateway ativo</label>
              <select
                name="gateway_ativo"
                defaultValue={config?.gateway_ativo ?? 'mercadopago'}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="nenhum">Nenhum (liberação manual)</option>
                <option value="mercadopago">Mercado Pago</option>
                <option value="asaas">Asaas</option>
                <option value="stripe">Stripe</option>
                <option value="efi">Efí Bank</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">Ambiente</label>
              <select
                name="gateway_ambiente"
                defaultValue={config?.gateway_ambiente ?? 'sandbox'}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="sandbox">Sandbox (Testes)</option>
                <option value="producao">Produção</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Desconto Trimestral (3 meses) %
              </label>
              <input
                name="desconto_trimestral"
                type="number"
                min={0}
                max={80}
                defaultValue={config?.desconto_trimestral ?? 10}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Desconto Semestral (6 meses) %
              </label>
              <input
                name="desconto_semestral"
                type="number"
                min={0}
                max={80}
                defaultValue={config?.desconto_semestral ?? 15}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Desconto Anual (12 meses) %
              </label>
              <input
                name="desconto_anual"
                type="number"
                min={0}
                max={80}
                defaultValue={config?.desconto_anual ?? 25}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                API Key / Token Privado{' '}
                {config?.gateway_api_key ? (
                  <span className="text-xs text-emerald-700">(configurada no banco)</span>
                ) : null}
              </label>
              <input
                name="gateway_api_key"
                type="password"
                placeholder="Deixe em branco para manter a atual"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Chave Pública (opcional)
              </label>
              <input
                name="gateway_public_key"
                type="text"
                defaultValue={config?.gateway_public_key ?? ''}
                placeholder="pk_..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Webhook Secret{' '}
                {config?.gateway_webhook_secret ? (
                  <span className="text-xs text-emerald-700">(configurado)</span>
                ) : null}
              </label>
              <input
                name="gateway_webhook_secret"
                type="password"
                placeholder="Deixe em branco para manter o atual"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-3">
              <button
                type="submit"
                className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
              >
                Salvar configurações
              </button>
            </div>
          </form>
        </section>

        {/* 3. Planos e Valores */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Planos e Valores</h2>
          <p className="mt-1 text-sm text-slate-600">
            Ajuste os nomes, preços mensais e limites exibidos para os clientes.
          </p>

          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {(planos ?? []).map((plano) => (
              <form
                key={plano.id}
                action={salvarPlanoSaasAction}
                className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4"
              >
                <input type="hidden" name="id" value={plano.id} />
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase text-slate-500">
                    {plano.slug}
                  </span>
                  <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
                    <input type="checkbox" name="ativo" defaultChecked={plano.ativo} />
                    Ativo
                  </label>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600">Nome</label>
                  <input
                    name="nome"
                    defaultValue={plano.nome}
                    required
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600">
                    Preço mensal (R$)
                  </label>
                  <input
                    name="preco_mensal"
                    type="number"
                    step="0.01"
                    min="0"
                    defaultValue={Number(plano.preco_mensal)}
                    required
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600">
                    Limite de perfis/radares
                  </label>
                  <input
                    name="limite_perfis"
                    type="number"
                    min="1"
                    defaultValue={plano.limite_perfis}
                    required
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600">Descrição</label>
                  <textarea
                    name="descricao"
                    rows={2}
                    defaultValue={plano.descricao ?? ''}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  className="mt-auto rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Salvar {plano.nome} ({formatarMoedaBRL(Number(plano.preco_mensal))})
                </button>
              </form>
            ))}
          </div>
        </section>

        {/* 4. Gestão de Clientes (Tenants) */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Clientes Cadastrados</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2 pr-4">Empresa / CNPJ</th>
                  <th className="py-2 pr-4">Plano</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">Trial até</th>
                  <th className="py-2 text-right">Ações rápidas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(tenants ?? []).map((t) => (
                  <tr key={t.id}>
                    <td className="py-3 pr-4">
                      <div className="font-medium text-slate-900">
                        {t.nome_fantasia || t.razao_social}
                      </div>
                      {t.cnpj ? (
                        <div className="font-mono text-xs text-slate-500">
                          {formatarCnpj(t.cnpj)}
                        </div>
                      ) : null}
                    </td>
                    <td className="py-3 pr-4 text-slate-600">{t.plano}</td>
                    <td className="py-3 pr-4">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                        {t.status_assinatura}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-slate-600">
                      {t.trial_ate ? formatarDataHoraBR(t.trial_ate) : '—'}
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-1.5">
                        <form action={atualizarStatusTenantAction}>
                          <input type="hidden" name="tenant_id" value={t.id} />
                          <input type="hidden" name="acao" value="estender_7d" />
                          <button className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100">
                            +7 dias trial
                          </button>
                        </form>
                        <form action={atualizarStatusTenantAction}>
                          <input type="hidden" name="tenant_id" value={t.id} />
                          <input type="hidden" name="acao" value="ativar" />
                          <button className="rounded bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-700">
                            Ativar
                          </button>
                        </form>
                        <form action={atualizarStatusTenantAction}>
                          <input type="hidden" name="tenant_id" value={t.id} />
                          <input type="hidden" name="acao" value="bloquear" />
                          <button className="rounded bg-red-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-700">
                            Bloquear
                          </button>
                        </form>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}