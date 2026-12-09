import type { ReactNode } from "react";
import Form from "next/form";
import Link from "next/link";
import { AutoSubmitSelect } from "./auto-submit-select";
import { MaterialIcon } from "./material-icon";
import { OpportunityCard, type OpportunityCardData } from "./opportunity-card";
import type { FormAction, SelectOption } from "./types";
import { cx, secondaryButtonClasses } from "./utils";

export interface KpiItem {
  label: string;
  /** Valor já formatado (ex.: "18", "R$ 1,42 mi"). */
  value: string;
}

/** Nomes dos parâmetros de busca (GET) enviados pela barra de filtros. */
export const OPPORTUNITY_FILTER_FIELDS = {
  query: "q",
  uf: "uf",
  modalidade: "modalidade",
  minScore: "score_min",
} as const;

export interface OpportunityFilters {
  /** Destino do formulário GET (normalmente a própria rota). Os filtros vão na query string. */
  action: string;
  values: {
    query?: string;
    uf?: string;
    modalidade?: string;
    minScore?: string;
  };
  ufOptions: SelectOption[];
  modalidadeOptions: SelectOption[];
  minScoreOptions: SelectOption[];
  /** Campos ocultos preservados ao filtrar (ex.: aba do funil ativa). */
  preservedParams?: Record<string, string>;
}

export interface FunnelTab {
  key: string;
  label: string;
  href: string;
}

export interface OportunidadesScreenProps {
  /** Ex.: "há 12 minutos". Omitir para esconder o indicador. */
  lastSyncLabel?: string;
  configureProfilesHref: string;
  kpis: KpiItem[];
  /** Bloco opcional exibido logo abaixo dos KPIs (ex.: card de indicação). */
  referralSlot?: ReactNode;
  filters: OpportunityFilters;
  funnelTabs: FunnelTab[];
  activeFunnelKey: string;
  opportunities: OpportunityCardData[];
  /** Opções do seletor de status de cada card. */
  statusOptions: SelectOption[];
  updateStatusAction: FormAction;
  emptyMessage?: string;
}

const filterSelectClasses =
  "select-chevron w-full rounded border border-light-outline-variant bg-light-surface py-2 pr-9 pl-3 font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none focus:ring-2 focus:ring-light-primary/20";

/** Tela "Oportunidades Monitoradas — RastrearGov" (Stitch). Renderizar dentro de `<AppShell>`. */
export function OportunidadesScreen({
  lastSyncLabel,
  configureProfilesHref,
  kpis,
  referralSlot,
  filters,
  funnelTabs,
  activeFunnelKey,
  opportunities,
  statusOptions,
  updateStatusAction,
  emptyMessage = "Nenhuma oportunidade encontrada para os filtros selecionados.",
}: OportunidadesScreenProps) {
  return (
    <>
      {/* Cabeçalho superior */}
      <header className="flex flex-col gap-gutter-md sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-md text-light-on-surface md:text-headline-lg">
            Oportunidades Monitoradas
          </h1>
          {lastSyncLabel ? (
            <div className="flex items-center gap-1.5 text-light-on-surface-variant">
              <MaterialIcon name="sync" className="text-[16px] text-success" />
              <p className="font-body text-body-sm">Última coleta PNCP: {lastSyncLabel}</p>
            </div>
          ) : null}
        </div>

        <Link href={configureProfilesHref} className={cx(secondaryButtonClasses, "shrink-0 px-4 py-2 text-label-lg")}>
          <MaterialIcon name="tune" className="text-[18px] text-light-on-surface-variant" />
          <span>Configurar Perfis</span>
        </Link>
      </header>

      {/* KPIs compactos */}
      {kpis.length > 0 ? (
        <section
          aria-label="Indicadores principais"
          className="grid grid-cols-1 items-stretch gap-gutter-md sm:grid-cols-2 xl:grid-cols-4"
        >
          {kpis.map((kpi) => (
            <article
              key={kpi.label}
              className="flex flex-col justify-between gap-gutter-xs rounded border border-light-outline-subtle bg-light-surface p-gutter-md"
            >
              <span className="font-body text-body-sm text-light-on-surface-variant">{kpi.label}</span>
              <span className="font-headline text-headline-md text-light-on-surface tabular-nums">{kpi.value}</span>
            </article>
          ))}
        </section>
      ) : null}

      {/* Card de indicação em destaque logo abaixo dos KPIs */}
      {referralSlot}

      {/* Barra de filtros + abas do funil */}
      <section
        aria-label="Filtros e funil de oportunidades"
        className="flex flex-col gap-gutter-md rounded border border-light-outline-subtle bg-light-surface p-gutter-md"
      >
        <Form action={filters.action} className="grid grid-cols-1 items-center gap-gutter-sm md:grid-cols-12">
          {filters.preservedParams
            ? Object.entries(filters.preservedParams).map(([name, value]) => (
                <input key={name} type="hidden" name={name} value={value} />
              ))
            : null}

          {/* Campo de busca */}
          <div className="relative flex items-center md:col-span-4">
            <MaterialIcon
              name="search"
              className="pointer-events-none absolute left-3 text-[18px] text-light-outline"
            />
            <input
              type="search"
              name={OPPORTUNITY_FILTER_FIELDS.query}
              defaultValue={filters.values.query}
              aria-label="Buscar por palavra-chave"
              placeholder="Buscar por objeto, órgão ou município..."
              className="w-full rounded border border-light-outline-variant bg-light-surface py-2 pr-3 pl-9 font-body text-body-md text-light-on-surface transition-colors duration-state-change placeholder:text-light-outline focus:border-light-primary focus:outline-none focus:ring-2 focus:ring-light-primary/20"
            />
          </div>

          <div className="md:col-span-2">
            <AutoSubmitSelect
              name={OPPORTUNITY_FILTER_FIELDS.uf}
              aria-label="Filtrar por UF"
              defaultValue={filters.values.uf}
              options={filters.ufOptions}
              className={filterSelectClasses}
            />
          </div>

          <div className="md:col-span-3">
            <AutoSubmitSelect
              name={OPPORTUNITY_FILTER_FIELDS.modalidade}
              aria-label="Filtrar por modalidade"
              defaultValue={filters.values.modalidade}
              options={filters.modalidadeOptions}
              className={filterSelectClasses}
            />
          </div>

          <div className="md:col-span-3">
            <AutoSubmitSelect
              name={OPPORTUNITY_FILTER_FIELDS.minScore}
              aria-label="Filtrar por score mínimo"
              defaultValue={filters.values.minScore}
              options={filters.minScoreOptions}
              className={filterSelectClasses}
            />
          </div>
        </Form>

        {/* Abas rápidas de funil */}
        <nav
          aria-label="Funil de oportunidades"
          className="flex flex-wrap items-center gap-gutter-sm border-t border-light-outline-subtle pt-gutter-sm"
        >
          {funnelTabs.map((tab) => {
            const active = tab.key === activeFunnelKey;
            return (
              <Link
                key={tab.key}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "rounded px-3 py-1.5 font-label text-label-md transition-colors duration-state-change",
                  active
                    ? "bg-light-primary text-light-on-primary"
                    : "bg-light-surface-container-low text-light-on-surface-variant hover:bg-light-surface-container",
                )}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>
      </section>

      {/* Lista de cards de oportunidades */}
      <section aria-label="Feed de oportunidades" className="flex flex-col gap-gutter-md">
        {opportunities.length > 0 ? (
          opportunities.map((opportunity) => (
            <OpportunityCard
              key={opportunity.id}
              opportunity={opportunity}
              statusOptions={statusOptions}
              updateStatusAction={updateStatusAction}
            />
          ))
        ) : (
          <div className="flex flex-col items-center gap-gutter-sm rounded border border-dashed border-light-outline-variant bg-light-surface p-gutter-xl text-center">
            <MaterialIcon name="radar" className="text-[28px] text-light-outline" />
            <p className="font-body text-body-md text-light-on-surface-variant">{emptyMessage}</p>
          </div>
        )}
      </section>
    </>
  );
}