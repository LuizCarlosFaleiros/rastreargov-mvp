import Link from 'next/link';
import { createClient as createAdminClient } from '@supabase/supabase-js';
import { requireSuperAdminContext } from '@/lib/supabase/auth';
import {
  atualizarStatusTenantAction,
  excluirLeadConsultaAction,
  salvarConfiguracoesSistemaAction,
  salvarPlanoSaasAction,
} from '@/actions/admin';
import { formatarDataCurtaBR, formatarDataHoraBR, formatarMoedaBRL } from '@/lib/format';
import { formatarCnpj } from '@/lib/cnpj';

export const dynamic = 'force-dynamic';

interface AdminPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

type AdminTab = 'leads' | 'clientes' | 'planos' | 'config';

const PAGE_SIZE = 25;

function getParam(val: string | string[] | undefined): string {
  if (typeof val === 'string') return val.trim();
  if (Array.isArray(val) && val[0]) return val[0].trim();
  return '';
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

function buildAdminHref(params: Record<string, string | number | undefined>): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && String(v).trim() !== '') {
      qs.set(k, String(v));
    }
  }
  const str = qs.toString();
  return str ? `/admin?${str}` : '/admin';
}

export default async function AdminPage({ searchParams }: AdminPageProps) {
  await requireSuperAdminContext();
  const params = await searchParams;

  const rawTab = getParam(params.tab);
  const activeTab: AdminTab =
    rawTab === 'clientes' || rawTab === 'planos' || rawTab === 'config' ? rawTab : 'leads';

  const erro = getParam(params.erro) || undefined;
  const sucesso = getParam(params.sucesso) || undefined;
  const busca = getParam(params.q);
  const filtroStatusLead = getParam(params.status_lead) || 'todos';
  const paginaAtual = Math.max(1, Number(getParam(params.page) || '1') || 1);
  const offset = (paginaAtual - 1) * PAGE_SIZE;

  const admin = createAdminClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );

  // Contadores gerais para as abas e KPIs de conversão
  const [
    { count: totalLeadsGeral },
    { count: totalLeadsConvertidos },
    { count: totalClientesGeral },
  ] = await Promise.all([
    admin.from('leads_consulta').select('id', { count: 'exact', head: true }),
    admin
      .from('leads_consulta')
      .select('id', { count: 'exact', head: true })
      .eq('convertido', true),
    admin.from('tenants').select('id', { count: 'exact', head: true }),
  ]);

  const totalLeads = totalLeadsGeral ?? 0;
  const convertidos = totalLeadsConvertidos ?? 0;
  const leadsQuentes = Math.max(0, totalLeads - convertidos);
  const taxaConversao = totalLeads > 0 ? Math.round((convertidos / totalLeads) * 100) : 0;

  // Dados específicos da aba ativa
  let leadsLista: Array<Record<string, unknown>> = [];
  let totalLeadsFiltrados = 0;

  let clientesLista: Array<Record<string, unknown>> = [];
  let totalClientesFiltrados = 0;

  let planosLista: Array<Record<string, unknown>> = [];
  let configSistema: Record<string, unknown> | null = null;

  if (activeTab === 'leads') {
    let queryLeads = admin
      .from('leads_consulta')
      .select('*', { count: 'exact' })
      .order('atualizado_em', { ascending: false })
      .range(offset, offset + PAGE_SIZE - 1);

    if (filtroStatusLead === 'quentes') {
      queryLeads = queryLeads.eq('convertido', false);
    } else if (filtroStatusLead === 'convertidos') {
      queryLeads = queryLeads.eq('convertido', true);
    }

    if (busca) {
      const cnpjLimpo = busca.replace(/\D/g, '');
      const termo = busca.replace(/[,()]/g, ' ').trim();
      if (cnpjLimpo.length >= 4) {
        queryLeads = queryLeads.or(
          `cnpj.ilike.%${cnpjLimpo}%,razao_social.ilike.%${termo}%,nome_fantasia.ilike.%${termo}%`
        );
      } else {
        queryLeads = queryLeads.or(
          `razao_social.ilike.%${termo}%,nome_fantasia.ilike.%${termo}%,cnae_principal.ilike.%${termo}%,uf.ilike.%${termo}%`
        );
      }
    }

    const { data, count } = await queryLeads;
    leadsLista = (data ?? []) as Array<Record<string, unknown>>;
    totalLeadsFiltrados = count ?? 0;
  }

  if (activeTab === 'clientes') {
    let queryTenants = admin
      .from('tenants')
      .select(
        'id, cnpj, razao_social, nome_fantasia, plano, status_assinatura, trial_ate, assinatura_valida_ate, criado_em',
        { count: 'exact' }
      )
      .order('criado_em', { ascending: false })
      .range(offset, offset + PAGE_SIZE - 1);

    if (busca) {
      const cnpjLimpo = busca.replace(/\D/g, '');
      const termo = busca.replace(/[,()]/g, ' ').trim();
      if (cnpjLimpo.length >= 4) {
        queryTenants = queryTenants.or(
          `cnpj.ilike.%${cnpjLimpo}%,razao_social.ilike.%${termo}%,nome_fantasia.ilike.%${termo}%`
        );
      } else {
        queryTenants = queryTenants.or(
          `razao_social.ilike.%${termo}%,nome_fantasia.ilike.%${termo}%,plano.ilike.%${termo}%`
        );
      }
    }

    const { data, count } = await queryTenants;
    clientesLista = (data ?? []) as Array<Record<string, unknown>>;
    totalClientesFiltrados = count ?? 0;
  }

  if (activeTab === 'planos') {
    const { data } = await admin.from('planos_saas').select('*').order('ordem', { ascending: true });
    planosLista = (data ?? []) as Array<Record<string, unknown>>;
  }

  if (activeTab === 'config') {
    const { data } = await admin.from('configuracoes_sistema').select('*').eq('id', 1).maybeSingle();
    configSistema = (data ?? null) as Record<string, unknown> | null;
  }

  const totalItensPagina =
    activeTab === 'leads' ? totalLeadsFiltrados : activeTab === 'clientes' ? totalClientesFiltrados : 0;
  const totalPaginas = Math.max(1, Math.ceil(totalItensPagina / PAGE_SIZE));

  const tabs: Array<{ key: AdminTab; label: string }> = [
    { key: 'leads', label: `Leads da Home (${totalLeads})` },
    { key: 'clientes', label: `Clientes (${totalClientesGeral ?? 0})` },
    { key: 'planos', label: 'Planos e Preços' },
    { key: 'config', label: 'Configurações & Gateway' },
  ];

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-6 sm:px-8 sm:py-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
              Super Admin • RastrearGov
            </p>
            <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
              Gestão Comercial, Leads e Plataforma
            </h1>
          </div>
          <Link
            href="/dashboard"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            ← Voltar ao Dashboard
          </Link>
        </header>

        {/* Navegação por Abas */}
        <nav aria-label="Seções do painel administrativo" className="flex flex-wrap gap-2">
          {tabs.map((t) => {
            const ativa = activeTab === t.key;
            return (
              <Link
                key={t.key}
                href={buildAdminHref({ tab: t.key })}
                className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                  ativa
                    ? 'bg-blue-700 text-white shadow-xs'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                {t.label}
              </Link>
            );
          })}
        </nav>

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

        {/* ABA 1: LEADS DA CONSULTA GRATUITA */}
        {activeTab === 'leads' && (
          <section className="space-y-4">
            {/* KPIs de Captação */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-medium text-slate-500">Total de Consultas</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">{totalLeads}</p>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4">
                <p className="text-xs font-medium text-amber-900">Leads Quentes (Sem Conta)</p>
                <p className="mt-1 text-2xl font-bold text-amber-950">{leadsQuentes}</p>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                <p className="text-xs font-medium text-emerald-900">Contas Criadas</p>
                <p className="mt-1 text-2xl font-bold text-emerald-950">{convertidos}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-medium text-slate-500">Taxa de Conversão</p>
                <p className="mt-1 text-2xl font-bold text-blue-700">{taxaConversao}%</p>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
              {/* Filtros e Busca */}
              <form method="GET" action="/admin" className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <input type="hidden" name="tab" value="leads" />
                <input
                  type="text"
                  name="q"
                  defaultValue={busca}
                  placeholder="Buscar por CNPJ, empresa, UF ou CNAE..."
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm sm:max-w-sm"
                />
                <select
                  name="status_lead"
                  defaultValue={filtroStatusLead}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="todos">Todos os leads</option>
                  <option value="quentes">Somente leads quentes</option>
                  <option value="convertidos">Somente contas criadas</option>
                </select>
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
                  >
                    Filtrar
                  </button>
                  {busca || filtroStatusLead !== 'todos' ? (
                    <Link
                      href={buildAdminHref({ tab: 'leads' })}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
                    >
                      Limpar
                    </Link>
                  ) : null}
                </div>
              </form>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                      <th className="py-2 pr-4">Empresa / CNPJ</th>
                      <th className="hidden py-2 pr-4 md:table-cell">Atividade (CNAE)</th>
                      <th className="py-2 pr-4">Editais</th>
                      <th className="py-2 pr-4">WhatsApp</th>
                      <th className="py-2 pr-4">Status</th>
                      <th className="hidden py-2 pr-4 sm:table-cell">Consulta</th>
                      <th className="py-2 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {leadsLista.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-sm text-slate-500">
                          Nenhum lead encontrado para os filtros informados.
                        </td>
                      </tr>
                    ) : (
                      leadsLista.map((lead) => {
                        const nomeEmpresa =
                          String(lead.nome_fantasia || lead.razao_social || 'Empresa');
                        const totalEnc = Number(lead.total_encontrado ?? 0);
                        const whatsapp = String(lead.whatsapp ?? '');
                        const textoMsg = encodeURIComponent(
                          `Olá! Vi que você consultou o CNPJ da *${nomeEmpresa}* no RastrearGov e encontramos *${totalEnc} licitações* abertas para o seu segmento. Quer que eu te ajude a ativar os alertas no WhatsApp?`
                        );
                        const linkWhatsApp = `https://wa.me/${whatsapp}?text=${textoMsg}`;

                        return (
                          <tr key={String(lead.id)}>
                            <td className="py-3 pr-4">
                              <div className="font-medium text-slate-900">{nomeEmpresa}</div>
                              <div className="font-mono text-xs text-slate-500">
                                {formatarCnpj(String(lead.cnpj ?? ''))}{' '}
                                {lead.uf ? `• ${String(lead.uf)}` : ''}
                              </div>
                            </td>
                            <td className="hidden max-w-xs py-3 pr-4 text-xs text-slate-600 md:table-cell">
                              <span className="line-clamp-2">
                                {String(lead.cnae_principal || '—')}
                              </span>
                            </td>
                            <td className="py-3 pr-4 font-semibold text-slate-800">{totalEnc}</td>
                            <td className="py-3 pr-4 font-mono text-xs text-slate-700">
                              {formatarWhatsAppExibicao(whatsapp)}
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
                            <td className="hidden py-3 pr-4 text-xs text-slate-600 sm:table-cell">
                              {formatarDataHoraBR(String(lead.atualizado_em ?? ''))}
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
                                  <input type="hidden" name="tab" value="leads" />
                                  <input type="hidden" name="lead_id" value={String(lead.id)} />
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

              {/* Paginação */}
              {totalPaginas > 1 && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 text-xs text-slate-600">
                  <span>
                    Página <strong>{paginaAtual}</strong> de <strong>{totalPaginas}</strong> ({totalLeadsFiltrados} registros)
                  </span>
                  <div className="flex items-center gap-2">
                    {paginaAtual > 1 ? (
                      <Link
                        href={buildAdminHref({
                          tab: 'leads',
                          q: busca,
                          status_lead: filtroStatusLead,
                          page: paginaAtual - 1,
                        })}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        ← Anterior
                      </Link>
                    ) : null}
                    {paginaAtual < totalPaginas ? (
                      <Link
                        href={buildAdminHref({
                          tab: 'leads',
                          q: busca,
                          status_lead: filtroStatusLead,
                          page: paginaAtual + 1,
                        })}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        Próxima →
                      </Link>
                    ) : null}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* ABA 2: CLIENTES CADASTRADOS */}
        {activeTab === 'clientes' && (
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-lg font-semibold text-slate-900">Clientes Cadastrados</h2>
              <form method="GET" action="/admin" className="flex items-center gap-2">
                <input type="hidden" name="tab" value="clientes" />
                <input
                  type="text"
                  name="q"
                  defaultValue={busca}
                  placeholder="Buscar empresa ou CNPJ..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm sm:w-64"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-slate-800"
                >
                  Buscar
                </button>
              </form>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-2 pr-4">Empresa / CNPJ</th>
                    <th className="py-2 pr-4">Plano</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="hidden py-2 pr-4 sm:table-cell">Vencimento / Trial</th>
                    <th className="py-2 text-right">Ações rápidas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {clientesLista.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-sm text-slate-500">
                        Nenhum cliente encontrado.
                      </td>
                    </tr>
                  ) : (
                    clientesLista.map((t) => {
                      const vencimento =
                        t.status_assinatura === 'trial'
                          ? t.trial_ate
                            ? `Trial até ${formatarDataCurtaBR(String(t.trial_ate))}`
                            : 'Trial sem data'
                          : t.assinatura_valida_ate
                            ? `Ativo até ${formatarDataCurtaBR(String(t.assinatura_valida_ate))}`
                            : 'Recorrente / Manual';

                      return (
                        <tr key={String(t.id)}>
                          <td className="py-3 pr-4">
                            <div className="font-medium text-slate-900">
                              {String(t.nome_fantasia || t.razao_social)}
                            </div>
                            {t.cnpj ? (
                              <div className="font-mono text-xs text-slate-500">
                                {formatarCnpj(String(t.cnpj))}
                              </div>
                            ) : null}
                          </td>
                          <td className="py-3 pr-4 text-slate-600">{String(t.plano)}</td>
                          <td className="py-3 pr-4">
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                              {String(t.status_assinatura)}
                            </span>
                          </td>
                          <td className="hidden py-3 pr-4 text-xs text-slate-600 sm:table-cell">
                            {vencimento}
                          </td>
                          <td className="py-3 text-right">
                            <div className="inline-flex flex-wrap justify-end gap-1.5">
                              <form action={atualizarStatusTenantAction}>
                                <input type="hidden" name="tab" value="clientes" />
                                <input type="hidden" name="tenant_id" value={String(t.id)} />
                                <input type="hidden" name="acao" value="estender_7d" />
                                <button className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100">
                                  +7d trial
                                </button>
                              </form>
                              <form action={atualizarStatusTenantAction}>
                                <input type="hidden" name="tab" value="clientes" />
                                <input type="hidden" name="tenant_id" value={String(t.id)} />
                                <input type="hidden" name="acao" value="ativar" />
                                <button className="rounded bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-700">
                                  Ativar
                                </button>
                              </form>
                              <form action={atualizarStatusTenantAction}>
                                <input type="hidden" name="tab" value="clientes" />
                                <input type="hidden" name="tenant_id" value={String(t.id)} />
                                <input type="hidden" name="acao" value="bloquear" />
                                <button className="rounded bg-red-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-700">
                                  Bloquear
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

            {totalPaginas > 1 && (
              <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-4 text-xs text-slate-600">
                <span>
                  Página <strong>{paginaAtual}</strong> de <strong>{totalPaginas}</strong>
                </span>
                <div className="flex gap-2">
                  {paginaAtual > 1 ? (
                    <Link
                      href={buildAdminHref({ tab: 'clientes', q: busca, page: paginaAtual - 1 })}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 font-semibold"
                    >
                      ← Anterior
                    </Link>
                  ) : null}
                  {paginaAtual < totalPaginas ? (
                    <Link
                      href={buildAdminHref({ tab: 'clientes', q: busca, page: paginaAtual + 1 })}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 font-semibold"
                    >
                      Próxima →
                    </Link>
                  ) : null}
                </div>
              </div>
            )}
          </section>
        )}

        {/* ABA 3: PLANOS E VALORES */}
        {activeTab === 'planos' && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-900">Planos e Valores</h2>
            <p className="mt-1 text-sm text-slate-600">
              Ajuste os nomes, preços mensais e limites de radares ativos exibidos para os clientes.
            </p>

            <div className="mt-5 grid gap-4 md:grid-cols-3">
              {planosLista.map((plano) => (
                <form
                  key={String(plano.id)}
                  action={salvarPlanoSaasAction}
                  className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4"
                >
                  <input type="hidden" name="tab" value="planos" />
                  <input type="hidden" name="id" value={String(plano.id)} />
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase text-slate-500">
                      {String(plano.slug)}
                    </span>
                    <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
                      <input type="checkbox" name="ativo" defaultChecked={Boolean(plano.ativo)} />
                      Ativo
                    </label>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600">Nome</label>
                    <input
                      name="nome"
                      defaultValue={String(plano.nome ?? '')}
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
                      defaultValue={Number(plano.preco_mensal ?? 0)}
                      required
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600">
                      Limite de perfis/radares ativos
                    </label>
                    <input
                      name="limite_perfis"
                      type="number"
                      min="1"
                      defaultValue={Number(plano.limite_perfis ?? 1)}
                      required
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600">Descrição</label>
                    <textarea
                      name="descricao"
                      rows={2}
                      defaultValue={String(plano.descricao ?? '')}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                    />
                  </div>

                  <button
                    type="submit"
                    className="mt-auto rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Salvar {String(plano.nome)} ({formatarMoedaBRL(Number(plano.preco_mensal ?? 0))})
                  </button>
                </form>
              ))}
            </div>
          </section>
        )}

        {/* ABA 4: CONFIGURAÇÕES E GATEWAY */}
        {activeTab === 'config' && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-900">
              Período de Testes (Trial), Descontos & Gateway de Pagamento
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Defina os dias grátis, os descontos para pacotes maiores e as credenciais do gateway.
            </p>

            <form action={salvarConfiguracoesSistemaAction} className="mt-5 grid gap-4 sm:grid-cols-3">
              <input type="hidden" name="tab" value="config" />
              <div>
                <label className="block text-sm font-medium text-slate-700">
                  Dias de teste grátis (padrão)
                </label>
                <input
                  name="trial_dias_padrao"
                  type="number"
                  min={0}
                  max={90}
                  defaultValue={Number(configSistema?.trial_dias_padrao ?? 7)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">Gateway ativo</label>
                <select
                  name="gateway_ativo"
                  defaultValue={String(configSistema?.gateway_ativo ?? 'mercadopago')}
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
                  defaultValue={String(configSistema?.gateway_ambiente ?? 'sandbox')}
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
                  defaultValue={Number(configSistema?.desconto_trimestral ?? 10)}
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
                  defaultValue={Number(configSistema?.desconto_semestral ?? 15)}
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
                  defaultValue={Number(configSistema?.desconto_anual ?? 25)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">
                  API Key / Token Privado{' '}
                  {configSistema?.gateway_api_key ? (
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
                  defaultValue={String(configSistema?.gateway_public_key ?? '')}
                  placeholder="pk_..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">
                  Webhook Secret{' '}
                  {configSistema?.gateway_webhook_secret ? (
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
        )}
      </div>
    </main>
  );
}