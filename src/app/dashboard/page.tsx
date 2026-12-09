import Link from 'next/link';
import { DashboardShell } from '@/components/domain/dashboard-shell';
import { ReferralBanner } from '@/components/domain/referral-banner';
import {
  OportunidadesScreen,
  type FunnelTab,
  type KpiItem,
} from '@/components/stitch/oportunidades-screen';
import type { OpportunityCardData } from '@/components/stitch/opportunity-card';
import type { SelectOption } from '@/components/stitch/types';
import { requireAuthContext } from '@/lib/supabase/auth';
import { createClient } from '@/lib/supabase/server';
import {
  formatarDataHoraBR,
  formatarMoedaBRL,
  formatarNumeroProcesso,
} from '@/lib/format';
import { atualizarStatusFunilAction } from '@/actions/matches';
import type { ResumoIA } from '@/lib/schemas/oportunidade';

export const dynamic = 'force-dynamic';

interface DashboardPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

interface MatchWithOportunidadeRow {
  id: string;
  score_aderencia: number | null;
  status_funil: string;
  resumo_ia_json: ResumoIA | null;
  criado_em: string;
  oportunidades:
    | {
        id: string;
        nome_orgao: string;
        municipio_nome: string | null;
        uf: string;
        modalidade: string;
        numero_processo: string;
        ano: number;
        objeto_bruto: string;
        valor_estimado: number | null;
        valor_sigiloso: boolean;
        data_encerramento: string | null;
        coletado_em: string;
      }
    | Array<{
        id: string;
        nome_orgao: string;
        municipio_nome: string | null;
        uf: string;
        modalidade: string;
        numero_processo: string;
        ano: number;
        objeto_bruto: string;
        valor_estimado: number | null;
        valor_sigiloso: boolean;
        data_encerramento: string | null;
        coletado_em: string;
      }>
    | null;
}

const STATUS_OPTIONS: SelectOption[] = [
  { value: 'novo', label: 'Novo' },
  { value: 'em_analise', label: 'Em Análise' },
  { value: 'participando', label: 'Participando' },
  { value: 'descartado', label: 'Descartado' },
];

const UF_OPTIONS: SelectOption[] = [
  { value: '', label: 'Todas as UFs' },
  { value: 'SP', label: 'São Paulo (SP)' },
  { value: 'MG', label: 'Minas Gerais (MG)' },
  { value: 'PR', label: 'Paraná (PR)' },
  { value: 'RJ', label: 'Rio de Janeiro (RJ)' },
  { value: 'SC', label: 'Santa Catarina (SC)' },
  { value: 'RS', label: 'Rio Grande do Sul (RS)' },
];

const MODALIDADE_OPTIONS: SelectOption[] = [
  { value: '', label: 'Todas as Modalidades' },
  { value: 'Dispensa de Licitação', label: 'Dispensa de Licitação' },
  { value: 'Pregão - Eletrônico', label: 'Pregão Eletrônico' },
  { value: 'Concorrência - Eletrônica', label: 'Concorrência Eletrônica' },
  { value: 'Inexigibilidade', label: 'Inexigibilidade' },
];

const MIN_SCORE_OPTIONS: SelectOption[] = [
  { value: '0', label: 'Todos os scores' },
  { value: '50', label: '≥ 50% aderência' },
  { value: '60', label: '≥ 60% aderência' },
  { value: '80', label: '≥ 80% aderência' },
];

function getSingleParam(val: string | string[] | undefined): string {
  if (typeof val === 'string') return val.trim();
  if (Array.isArray(val) && val[0]) return val[0].trim();
  return '';
}

function buildFunnelHref(baseParams: Record<string, string>, statusKey: string): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(baseParams)) {
    if (v) qs.set(k, v);
  }
  qs.set('status', statusKey);
  return `/dashboard?${qs.toString()}`;
}

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const auth = await requireAuthContext();
  const bloqueado = auth.acessoBloqueado;
  const params = await searchParams;

  const sucesso = getSingleParam(params.sucesso);
  const boasVindas = getSingleParam(params.boas_vindas) === '1';
  const queryText = getSingleParam(params.q);
  const ufFilter = getSingleParam(params.uf).toUpperCase();
  const modalidadeFilter = getSingleParam(params.modalidade);
  const minScoreParam = getSingleParam(params.score_min) || '0';
  const minScore = Number.isFinite(Number(minScoreParam)) ? Number(minScoreParam) : 0;
  const activeFunnelKey = getSingleParam(params.status) || 'novo';

  const supabase = await createClient();

  const [{ data: rawMatches }, { count: alertasEnviadosCount }, { data: ultimaColeta }] =
    await Promise.all([
      supabase
        .from('matches_oportunidades')
        .select(
          'id, score_aderencia, status_funil, resumo_ia_json, criado_em, oportunidades(id, nome_orgao, municipio_nome, uf, modalidade, numero_processo, ano, objeto_bruto, valor_estimado, valor_sigiloso, data_encerramento, coletado_em)'
        )
        .eq('tenant_id', auth.tenantId)
        .order('score_aderencia', { ascending: false, nullsFirst: false })
        .order('criado_em', { ascending: false })
        .limit(100),
      supabase
        .from('notificacoes_log')
        .select('id', { count: 'exact', head: true })
        .eq('tenant_id', auth.tenantId)
        .eq('status_envio', 'enviado'),
      supabase
        .from('oportunidades')
        .select('coletado_em')
        .order('coletado_em', { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

  const allMatches = ((rawMatches ?? []) as unknown as MatchWithOportunidadeRow[])
    .map((m) => {
      const op = Array.isArray(m.oportunidades) ? m.oportunidades[0] : m.oportunidades;
      return op ? { ...m, op } : null;
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  const countPorStatus = {
    novo: allMatches.filter((m) => m.status_funil === 'novo').length,
    em_analise: allMatches.filter((m) => m.status_funil === 'em_analise').length,
    participando: allMatches.filter((m) => m.status_funil === 'participando').length,
    descartado: allMatches.filter((m) => m.status_funil === 'descartado').length,
  };

  const filtered = allMatches.filter(({ op, score_aderencia, status_funil, resumo_ia_json }) => {
    if (status_funil !== activeFunnelKey) return false;
    if ((score_aderencia ?? 0) < minScore) return false;
    if (ufFilter && op.uf.toUpperCase() !== ufFilter) return false;
    if (modalidadeFilter && !op.modalidade.toLowerCase().includes(modalidadeFilter.toLowerCase())) {
      return false;
    }
    if (queryText) {
      const q = queryText.toLowerCase();
      const haystack = bloqueado
        ? [op.modalidade, op.uf].join(' ').toLowerCase()
        : [
            op.nome_orgao,
            op.municipio_nome ?? '',
            op.objeto_bruto,
            resumo_ia_json?.resumo_executivo ?? '',
            op.numero_processo,
          ]
            .join(' ')
            .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  const qualificadosCount = allMatches.filter((m) => (m.score_aderencia ?? 0) >= 60).length;
  const dispensasCount = allMatches.filter((m) =>
    m.op.modalidade.toLowerCase().includes('dispensa')
  ).length;
  const volumeFiltrado = filtered.reduce((acc, item) => {
    if (item.op.valor_sigiloso || item.op.valor_estimado === null) return acc;
    return acc + Number(item.op.valor_estimado);
  }, 0);

  const kpis: KpiItem[] = [
    { label: 'Matches Qualificados (≥60%)', value: String(qualificadosCount) },
    { label: 'Dispensas Monitoradas', value: String(dispensasCount) },
    {
      label: 'Volume Estimado Filtrado',
      value: volumeFiltrado > 0 ? formatarMoedaBRL(volumeFiltrado) : 'R$ 0,00',
    },
    { label: 'Alertas Enviados (WhatsApp)', value: String(alertasEnviadosCount ?? 0) },
  ];

  const baseFilterParams = {
    q: queryText,
    uf: ufFilter,
    modalidade: modalidadeFilter,
    score_min: minScoreParam,
  };

  const funnelTabs: FunnelTab[] = [
    { key: 'novo', label: `Novos (${countPorStatus.novo})`, href: buildFunnelHref(baseFilterParams, 'novo') },
    {
      key: 'em_analise',
      label: `Em Análise (${countPorStatus.em_analise})`,
      href: buildFunnelHref(baseFilterParams, 'em_analise'),
    },
    {
      key: 'participando',
      label: `Participando (${countPorStatus.participando})`,
      href: buildFunnelHref(baseFilterParams, 'participando'),
    },
    {
      key: 'descartado',
      label: `Descartados (${countPorStatus.descartado})`,
      href: buildFunnelHref(baseFilterParams, 'descartado'),
    },
  ];

  const opportunities: OpportunityCardData[] = filtered.map((m) => {
    const resumo = m.resumo_ia_json;
    const valorNumerico = !m.op.valor_sigiloso && m.op.valor_estimado !== null;
    const municipioUf = m.op.municipio_nome ? `${m.op.municipio_nome} - ${m.op.uf}` : m.op.uf;

    return {
      id: m.id,
      scorePercent: m.score_aderencia ?? 0,
      modalidade: m.op.modalidade,
      orgaoLabel: bloqueado
        ? `Órgão e município ocultos (${m.op.uf})`
        : `${m.op.nome_orgao} (${municipioUf})`,
      referenceLabel: bloqueado
        ? 'Processo bloqueado — escolha um plano para desbloquear'
        : `Processo ${formatarNumeroProcesso(m.op.numero_processo, m.op.ano)}`,
      summary: bloqueado
        ? 'Seu período de testes encerrou. Assine um plano para revelar o município, o órgão, o resumo completo da IA e o link do edital.'
        : resumo?.resumo_executivo || m.op.objeto_bruto.slice(0, 220),
      criticalRequirements: bloqueado
        ? []
        : (resumo?.exigencias_criticas ?? []).map((label) => ({ label })),
      estimatedValueLabel: formatarMoedaBRL(m.op.valor_estimado, m.op.valor_sigiloso),
      estimatedValueIsNumeric: valorNumerico,
      deadlineLabel: m.op.data_encerramento
        ? `Encerra em ${formatarDataHoraBR(m.op.data_encerramento)}`
        : 'Prazo não informado',
      status: m.status_funil,
      detailsHref: bloqueado ? '/assinatura' : `/oportunidades/${m.id}`,
    };
  });

  const lastSyncLabel = ultimaColeta?.coletado_em
    ? formatarDataHoraBR(ultimaColeta.coletado_em)
    : 'Aguardando primeira coleta';

  const appBaseUrl = (process.env.NEXT_PUBLIC_APP_URL || 'https://rastreargov-mvp.vercel.app').replace(
    /\/$/,
    ''
  );
  const refCodigo = auth.empresa.cnpj
    ? auth.empresa.cnpj.replace(/\D/g, '')
    : auth.tenantId.slice(0, 8);
  const referralUrl = `${appBaseUrl}/cadastro?ref=${refCodigo}`;
  const nomeEmpresa = auth.empresa.nomeFantasia || auth.empresa.razaoSocial;

  return (
    <DashboardShell auth={auth} activeKey="oportunidades">
      {sucesso ? (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {sucesso}
        </div>
      ) : null}

      {boasVindas && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-950">
          <div>
            <p className="font-semibold">
              Bem-vindo ao RastrearGov! Seu teste gratuito está ativo
              {auth.diasRestantesTrial !== null ? ` (${auth.diasRestantesTrial} dias restantes)` : ''}.
            </p>
            <p className="text-xs text-emerald-800">
              Já cruzamos seu CNPJ com os editais abertos abaixo. Você pode refinar palavras-chave e ativar o WhatsApp a qualquer momento.
            </p>
          </div>
          <Link
            href="/perfis"
            className="rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            Ajustar radar e WhatsApp
          </Link>
        </div>
      )}

      {bloqueado && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-5 py-4 text-sm text-amber-950">
          <div>
            <p className="font-semibold">Seu período de testes encerrou.</p>
            <p className="text-amber-800">
              Você ainda pode ver o volume e o score das oportunidades, mas município, órgão e editais estão bloqueados.
            </p>
          </div>
          <Link
            href="/assinatura"
            className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700"
          >
            Escolher um plano
          </Link>
        </div>
      )}

      <OportunidadesScreen
        lastSyncLabel={lastSyncLabel}
        configureProfilesHref="/perfis"
        kpis={kpis}
        referralSlot={
          !bloqueado ? (
            <ReferralBanner referralUrl={referralUrl} empresaNome={nomeEmpresa} />
          ) : null
        }
        filters={{
          action: '/dashboard',
          values: {
            query: queryText,
            uf: ufFilter,
            modalidade: modalidadeFilter,
            minScore: minScoreParam,
          },
          ufOptions: UF_OPTIONS,
          modalidadeOptions: MODALIDADE_OPTIONS,
          minScoreOptions: MIN_SCORE_OPTIONS,
          preservedParams: { status: activeFunnelKey },
        }}
        funnelTabs={funnelTabs}
        activeFunnelKey={activeFunnelKey}
        opportunities={opportunities}
        statusOptions={STATUS_OPTIONS}
        updateStatusAction={atualizarStatusFunilAction}
        emptyMessage="Nenhuma oportunidade encontrada com os filtros atuais. Experimente reduzir o score mínimo ou trocar a aba do funil."
      />
    </DashboardShell>
  );
}