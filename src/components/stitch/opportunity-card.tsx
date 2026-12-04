import Link from "next/link";
import { AutoSubmitSelect } from "./auto-submit-select";
import { MaterialIcon } from "./material-icon";
import type { CriticalRequirement, FormAction, SelectOption } from "./types";
import { cx, primaryButtonClasses, scoreBadgeClasses } from "./utils";

/** Dados de exibição de um card de oportunidade (valores já formatados pela página). */
export interface OpportunityCardData {
  /** Identificador enviado no FormData ao alterar o status. */
  id: string;
  /** Score de aderência (0–100). */
  scorePercent: number;
  /** Ex.: "Dispensa de Licitação". */
  modalidade: string;
  /** Ex.: "Município de Nhandeara - SP". */
  orgaoLabel: string;
  /** Ex.: "PNCP #0482/2026". */
  referenceLabel: string;
  /** Resumo executivo gerado pela IA. */
  summary: string;
  criticalRequirements: CriticalRequirement[];
  /** Ex.: "R$ 148.500,00" ou "Valor Sigiloso". */
  estimatedValueLabel: string;
  /** Use `false` para textos não numéricos (ex.: "Valor Sigiloso"). Padrão: true. */
  estimatedValueIsNumeric?: boolean;
  /** Ex.: "Encerra em 12/12 às 10:00". */
  deadlineLabel: string;
  /** Valor atual do status no funil (deve existir em `statusOptions`). */
  status: string;
  detailsHref: string;
}

/** Nomes dos campos enviados pela action de alteração de status. */
export const OPPORTUNITY_STATUS_FORM_FIELDS = {
  id: "oportunidade_id",
  status: "status",
} as const;

export interface OpportunityCardProps {
  opportunity: OpportunityCardData;
  statusOptions: SelectOption[];
  /** Server Action disparada ao trocar o status (recebe `oportunidade_id` e `status`). */
  updateStatusAction: FormAction;
}

export function OpportunityCard({ opportunity, statusOptions, updateStatusAction }: OpportunityCardProps) {
  const numericValue = opportunity.estimatedValueIsNumeric ?? true;

  return (
    <article className="flex flex-col gap-gutter-md rounded border border-light-outline-subtle bg-light-surface p-gutter-lg transition-colors duration-state-change hover:border-light-outline-variant">
      {/* Topo do card */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <span
            className={cx(
              "inline-flex items-center gap-1 rounded-full px-2.5 py-1",
              scoreBadgeClasses(opportunity.scorePercent),
            )}
          >
            <MaterialIcon name="auto_awesome" filled className="text-[14px]" />
            <span className="font-label text-label-md tabular-nums">{opportunity.scorePercent}% Aderência</span>
          </span>
          <span className="inline-flex items-center rounded border border-light-outline-subtle bg-light-surface-container px-2.5 py-1 text-light-on-surface-variant">
            <span className="font-label text-label-md">{opportunity.modalidade}</span>
          </span>
          <span className="font-title text-title-md text-light-on-surface">{opportunity.orgaoLabel}</span>
        </div>
        <span className="font-label text-label-md text-light-outline tabular-nums">{opportunity.referenceLabel}</span>
      </div>

      {/* Meio: Resumo Executivo IA */}
      <p className="max-w-prose text-pretty font-body text-body-md text-light-on-surface-variant">
        {opportunity.summary}
      </p>

      {/* Tags de Exigências Críticas */}
      {opportunity.criticalRequirements.length > 0 ? (
        <ul className="flex flex-wrap items-center gap-gutter-sm" aria-label="Exigências críticas">
          {opportunity.criticalRequirements.map((requirement, index) => (
            <li
              key={`${requirement.label}-${index}`}
              className="inline-flex items-center gap-1 rounded bg-warning-container px-2.5 py-1 text-on-warning-container"
            >
              <MaterialIcon name={requirement.icon ?? "warning"} className="text-[14px]" />
              <span className="font-label text-label-md">{requirement.label}</span>
            </li>
          ))}
        </ul>
      ) : null}

      {/* Rodapé do card */}
      <div className="flex flex-col gap-gutter-md border-t border-light-outline-subtle pt-gutter-md sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-gutter-lg">
          <div className="flex flex-col">
            <span className="font-label text-label-md text-light-outline">Valor Estimado</span>
            <span className={cx("font-title text-title-md text-light-on-surface", numericValue && "tabular-nums")}>
              {opportunity.estimatedValueLabel}
            </span>
          </div>
          <div className="flex flex-col">
            <span className="font-label text-label-md text-light-outline">Prazo Limite</span>
            <span className="font-body text-body-md text-light-on-surface tabular-nums">
              {opportunity.deadlineLabel}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <form action={updateStatusAction}>
            <input type="hidden" name={OPPORTUNITY_STATUS_FORM_FIELDS.id} value={opportunity.id} />
            <AutoSubmitSelect
              name={OPPORTUNITY_STATUS_FORM_FIELDS.status}
              aria-label="Alterar status da oportunidade"
              defaultValue={opportunity.status}
              options={statusOptions}
              className="rounded border border-light-outline-variant bg-light-surface py-2 pr-9 pl-3 font-label text-label-md text-light-on-surface focus:border-light-primary focus:outline-none focus:ring-2 focus:ring-light-primary/20"
            />
          </form>
          <Link href={opportunity.detailsHref} className={cx(primaryButtonClasses, "px-4 py-2 text-label-lg")}>
            Ver Detalhes
          </Link>
        </div>
      </div>
    </article>
  );
}
