import Link from "next/link";
import { AutoSubmitSelect } from "./auto-submit-select";
import { CopyTextButton } from "./copy-text-button";
import { MaterialIcon } from "./material-icon";
import type { CriticalRequirement, FormAction, SelectOption } from "./types";
import { cx, fieldClasses, primaryButtonClasses, scoreBadgeClasses, secondaryButtonClasses } from "./utils";

/** Resultado da análise por IA, já validado (Zod) e pronto para exibição. */
export interface OpportunityAiAnalysis {
  scorePercent: number;
  /** Ex.: "Alta", "Média", "Baixa". */
  confidenceLabel: string;
  executiveSummary: string;
  scoreJustification: string;
  criticalRequirements: CriticalRequirement[];
}

export interface OpportunityDetailData {
  /** Identificador enviado no FormData das actions. */
  id: string;
  /** Ex.: "Processo 042/2026 — Nhandeara/SP". */
  breadcrumbLabel: string;
  modalidade: string;
  /** Exibe o selo "PNCP Oficial". */
  isOfficialPncp: boolean;
  /** Ex.: "Município de Nhandeara — SP". */
  orgaoTitle: string;
  /** CNPJ já formatado. */
  cnpjLabel: string;
  /** Ex.: "Processo Administrativo nº 042/2026". */
  processoLabel: string;
  /** `null` enquanto a análise ainda não foi processada. */
  ai: OpportunityAiAnalysis | null;
  originalObject: string;
  /** Ex.: "R$ 148.500,00" ou "Valor Sigiloso". */
  estimatedValueLabel: string;
  publishedAtLabel: string | null;
  /** Ex.: "12/12/2026 às 10:00". */
  deadlineLabel: string | null;
  /** URL oficial do edital (PNCP/portal). */
  officialUrl: string;
  /** Status atual no funil (deve existir em `statusOptions`). */
  status: string;
}

/** Nomes dos campos enviados pelas actions da tela de detalhe. */
export const OPPORTUNITY_DETAIL_FORM_FIELDS = {
  id: "oportunidade_id",
  status: "status",
  notes: "anotacoes",
} as const;

export interface DetalheOportunidadeScreenProps {
  opportunity: OpportunityDetailData;
  listHref: string;
  /** Destino do botão "Voltar". Padrão: `listHref`. */
  backHref?: string;
  statusOptions: SelectOption[];
  updateStatusAction: FormAction;
  /** Server Action que envia o resumo para o WhatsApp (via WhatsAppProvider no servidor). */
  sendWhatsAppAction: FormAction;
  saveNotesAction: FormAction;
  notesDefaultValue?: string;
  /** Mensagem exibida após salvar a nota (ex.: "Nota salva."). */
  notesStatusMessage?: string | null;
  /** Mensagem exibida após enviar o resumo no WhatsApp. */
  whatsAppStatusMessage?: string | null;
}

/** Tela "Detalhe da Oportunidade — RastrearGov" (Stitch). Renderizar dentro de `<AppShell>`. */
export function DetalheOportunidadeScreen({
  opportunity,
  listHref,
  backHref,
  statusOptions,
  updateStatusAction,
  sendWhatsAppAction,
  saveNotesAction,
  notesDefaultValue,
  notesStatusMessage,
  whatsAppStatusMessage,
}: DetalheOportunidadeScreenProps) {
  const { ai } = opportunity;

  return (
    <>
      {/* Topo contextual: Breadcrumb + Botão Voltar */}
      <header className="flex flex-wrap items-center justify-between gap-gutter-md">
        <nav aria-label="Breadcrumb" className="flex items-center gap-gutter-xs text-light-on-surface-variant">
          <Link
            href={listHref}
            className="font-label text-label-lg text-light-on-surface-variant transition-colors duration-state-change hover:text-light-primary"
          >
            Oportunidades
          </Link>
          <MaterialIcon name="chevron_right" className="text-[16px] text-light-outline" />
          <span aria-current="page" className="font-label text-label-lg text-light-on-surface">
            {opportunity.breadcrumbLabel}
          </span>
        </nav>

        <Link
          href={backHref ?? listHref}
          className={cx(secondaryButtonClasses, "shrink-0 gap-1.5 px-3.5 py-2 text-label-lg")}
        >
          <MaterialIcon name="arrow_back" className="text-[18px] text-light-on-surface-variant" />
          <span>Voltar</span>
        </Link>
      </header>

      {/* Layout em 2 colunas (8/12 + 4/12) */}
      <div className="grid grid-cols-1 items-start gap-gutter-lg lg:grid-cols-12">
        {/* Coluna Esquerda */}
        <div className="flex flex-col gap-gutter-lg lg:col-span-8">
          {/* Cabeçalho do Edital */}
          <section
            aria-label="Cabeçalho do edital"
            className="flex flex-col gap-gutter-sm rounded border border-light-outline-subtle bg-light-surface p-gutter-lg"
          >
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <span className="inline-flex items-center rounded bg-light-primary-container px-2.5 py-1 text-light-on-primary-container">
                <span className="font-label text-label-md">{opportunity.modalidade}</span>
              </span>
              {opportunity.isOfficialPncp ? (
                <span className="inline-flex items-center gap-1 rounded border border-light-outline-subtle bg-light-surface-container px-2.5 py-1 text-light-on-surface-variant">
                  <MaterialIcon name="verified" className="text-[14px] text-light-primary" />
                  <span className="font-label text-label-md">PNCP Oficial</span>
                </span>
              ) : null}
            </div>

            <h1 className="text-balance font-headline text-headline-lg text-light-on-surface">
              {opportunity.orgaoTitle}
            </h1>

            <div className="flex flex-wrap items-center gap-gutter-md text-light-on-surface-variant">
              <span className="font-body text-body-sm tabular-nums">CNPJ: {opportunity.cnpjLabel}</span>
              <span className="text-light-outline-variant" aria-hidden="true">
                •
              </span>
              <span className="font-body text-body-sm tabular-nums">{opportunity.processoLabel}</span>
            </div>
          </section>

          {/* Card em destaque: Análise Inteligente (IA) */}
          <section
            aria-label="Análise Inteligente por IA"
            className="flex flex-col gap-gutter-md rounded border border-light-primary/30 bg-light-surface p-gutter-lg"
          >
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-subtle pb-gutter-md">
              <div className="flex items-center gap-gutter-sm">
                <MaterialIcon name="auto_awesome" filled className="text-[20px] text-light-primary" />
                <h2 className="font-headline text-headline-md text-light-on-surface">Análise Inteligente (IA)</h2>
              </div>

              {ai ? (
                <div className="flex flex-wrap items-center gap-gutter-sm">
                  <span
                    className={cx(
                      "inline-flex items-center gap-1 rounded-full px-3 py-1",
                      scoreBadgeClasses(ai.scorePercent),
                    )}
                  >
                    <MaterialIcon name="check_circle" filled className="text-[14px]" />
                    <span className="font-label text-label-md tabular-nums">{ai.scorePercent}% de Aderência</span>
                  </span>
                  <span className="inline-flex items-center rounded bg-light-surface-container px-2.5 py-1 text-light-on-surface-variant">
                    <span className="font-label text-label-md">Confiança da extração: {ai.confidenceLabel}</span>
                  </span>
                </div>
              ) : null}
            </div>

            {ai ? (
              <>
                <div className="flex flex-col gap-gutter-xs">
                  <h3 className="font-title text-title-md text-light-on-surface">Resumo Executivo</h3>
                  <p className="text-pretty font-body text-body-md text-light-on-surface-variant">
                    {ai.executiveSummary}
                  </p>
                </div>

                <div className="flex flex-col gap-gutter-xs rounded border border-light-outline-subtle bg-light-surface-container-low p-gutter-md">
                  <h3 className="font-label text-label-lg text-light-on-surface">Justificativa do Score</h3>
                  <p className="text-pretty font-body text-body-md text-light-on-surface-variant">
                    {ai.scoreJustification}
                  </p>
                </div>

                {ai.criticalRequirements.length > 0 ? (
                  <div className="flex flex-col gap-gutter-sm rounded border border-warning/25 bg-warning-container/60 p-gutter-md">
                    <div className="flex items-center gap-gutter-sm text-on-warning-container">
                      <MaterialIcon name="warning" className="text-[18px]" />
                      <h3 className="font-label text-label-lg">Exigências Críticas Detectadas</h3>
                    </div>
                    <ul className="flex flex-col gap-gutter-sm">
                      {ai.criticalRequirements.map((requirement, index) => (
                        <li
                          key={`${requirement.label}-${index}`}
                          className="flex items-start gap-gutter-sm text-on-warning-container"
                        >
                          <MaterialIcon name={requirement.icon ?? "error"} className="mt-0.5 shrink-0 text-[16px]" />
                          <span className="font-body text-body-md">{requirement.label}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </>
            ) : (
              <div className="flex items-center gap-gutter-sm rounded border border-light-outline-subtle bg-light-surface-container-low p-gutter-md text-light-on-surface-variant">
                <MaterialIcon name="hourglass_top" className="text-[18px]" />
                <p className="font-body text-body-md">A análise por IA deste edital ainda está em processamento.</p>
              </div>
            )}
          </section>

          {/* Card secundário: Objeto Original do Edital */}
          <section
            aria-label="Objeto original do edital"
            className="flex flex-col gap-gutter-md rounded border border-light-outline-subtle bg-light-surface p-gutter-lg"
          >
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <h2 className="font-title text-title-md text-light-on-surface">Objeto Original do Edital</h2>
              <CopyTextButton text={opportunity.originalObject} />
            </div>
            <p className="text-pretty rounded border border-light-outline-subtle bg-light-surface-container-low p-gutter-md font-body text-body-md text-light-on-surface-variant">
              {opportunity.originalObject}
            </p>
          </section>
        </div>

        {/* Coluna Direita (sticky) */}
        <aside
          aria-label="Resumo financeiro e ações"
          className="flex flex-col gap-gutter-lg lg:sticky lg:top-gutter-lg lg:col-span-4"
        >
          {/* Resumo Financeiro e Prazos */}
          <section className="flex flex-col gap-gutter-md rounded border border-light-outline-subtle bg-light-surface p-gutter-lg">
            <h2 className="font-title text-title-md text-light-on-surface">Resumo Financeiro e Prazos</h2>

            <div className="flex flex-col gap-gutter-xs border-b border-light-outline-subtle pb-gutter-md">
              <span className="font-label text-label-md text-light-outline">Valor Estimado Global</span>
              <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
                {opportunity.estimatedValueLabel}
              </span>
            </div>

            <div className="flex flex-col gap-gutter-sm">
              {opportunity.publishedAtLabel ? (
                <div className="flex items-center justify-between gap-gutter-sm">
                  <span className="font-body text-body-sm text-light-on-surface-variant">Data de Publicação</span>
                  <span className="font-label text-label-lg text-light-on-surface tabular-nums">
                    {opportunity.publishedAtLabel}
                  </span>
                </div>
              ) : null}

              {opportunity.deadlineLabel ? (
                <div className="flex flex-wrap items-center justify-between gap-gutter-xs rounded border border-warning/25 bg-warning-container/60 px-3 py-2">
                  <div className="flex items-center gap-1.5 text-on-warning-container">
                    <MaterialIcon name="schedule" className="text-[16px]" />
                    <span className="font-label text-label-md">Encerramento</span>
                  </div>
                  <span className="font-label text-label-md text-on-warning-container tabular-nums">
                    {opportunity.deadlineLabel}
                  </span>
                </div>
              ) : null}
            </div>
          </section>

          {/* Ações e Funil */}
          <section className="flex flex-col gap-gutter-md rounded border border-light-outline-subtle bg-light-surface p-gutter-lg">
            <h2 className="font-title text-title-md text-light-on-surface">Ações e Funil</h2>

            <form action={updateStatusAction}>
              <input type="hidden" name={OPPORTUNITY_DETAIL_FORM_FIELDS.id} value={opportunity.id} />
              <label className="flex w-full flex-col gap-1.5">
                <span className="font-label text-label-lg text-light-on-surface">Status no Funil</span>
                <AutoSubmitSelect
                  name={OPPORTUNITY_DETAIL_FORM_FIELDS.status}
                  defaultValue={opportunity.status}
                  options={statusOptions}
                  className="w-full rounded border border-light-outline-variant bg-light-surface py-2 pr-9 pl-3 font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none focus:ring-2 focus:ring-light-primary/20"
                />
              </label>
            </form>

            <div className="flex flex-col gap-gutter-sm">
              <a
                href={opportunity.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={cx(primaryButtonClasses, "w-full px-3 py-2.5 text-body-sm")}
              >
                <span>Abrir Edital Oficial no PNCP</span>
                <MaterialIcon name="open_in_new" className="shrink-0 text-[18px]" />
              </a>

              <form action={sendWhatsAppAction} className="flex flex-col gap-gutter-xs">
                <input type="hidden" name={OPPORTUNITY_DETAIL_FORM_FIELDS.id} value={opportunity.id} />
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-gutter-sm rounded bg-success px-3 py-2.5 font-label text-body-sm text-on-success transition-colors duration-state-change ease-state-change hover:bg-whatsapp focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-success/30"
                >
                  <MaterialIcon name="chat" className="shrink-0 text-[18px]" />
                  <span>Enviar Resumo no WhatsApp</span>
                </button>
                {whatsAppStatusMessage ? (
                  <span role="status" className="text-center font-body text-body-sm text-success">
                    {whatsAppStatusMessage}
                  </span>
                ) : null}
              </form>
            </div>

            {/* Anotações internas da equipe */}
            <form
              action={saveNotesAction}
              className="flex flex-col gap-gutter-sm border-t border-light-outline-subtle pt-gutter-md"
            >
              <input type="hidden" name={OPPORTUNITY_DETAIL_FORM_FIELDS.id} value={opportunity.id} />
              <label htmlFor="stitch-team-notes" className="font-label text-label-lg text-light-on-surface">
                Anotações internas da equipe
              </label>
              <textarea
                id="stitch-team-notes"
                name={OPPORTUNITY_DETAIL_FORM_FIELDS.notes}
                rows={3}
                defaultValue={notesDefaultValue}
                placeholder="Ex.: Verificar disponibilidade de equipe técnica para visita técnica..."
                className={cx(fieldClasses, "px-3 py-2")}
              />
              <div className="flex items-center justify-between gap-gutter-sm">
                {notesStatusMessage ? (
                  <span role="status" className="font-body text-body-sm text-success">
                    {notesStatusMessage}
                  </span>
                ) : null}
                <button type="submit" className={cx(secondaryButtonClasses, "ml-auto px-3.5 py-1.5 text-label-md")}>
                  Salvar nota
                </button>
              </div>
            </form>
          </section>
        </aside>
      </div>
    </>
  );
}
