import Link from "next/link";
import { MaterialIcon } from "./material-icon";
import { KeywordChipsField, UfMultiSelect } from "./profile-form-fields";
import { ToggleSwitch } from "./toggle-switch";
import type { FormAction, SelectOption } from "./types";
import { cx, primaryButtonClasses, secondaryButtonClasses } from "./utils";

export interface MonitoringProfileValues {
  id?: string;
  name: string;
  active: boolean;
  positiveKeywords: string[];
  negativeKeywords: string[];
  nationwide: boolean;
  ufs: string[];
  municipalities: string;
  minValue: string;
  maxValue: string;
}

export interface WhatsAppAlertValues {
  channelActive: boolean;
  phone: string;
  minScore: string;
  dailyDigest: boolean;
  immediateDispensas: boolean;
}

export interface WhatsAppPreview {
  headerLabel: string;
  timeLabel: string;
  orgaoLabel: string;
  valueLabel: string;
  summary: string;
  linkLabel: string;
}

export const MONITORING_PROFILE_FORM_FIELDS = {
  id: "perfil_id",
  name: "nome",
  active: "ativo",
  positiveKeywords: "palavras_positivas",
  negativeKeywords: "palavras_negativas",
  nationwide: "nacional",
  ufs: "ufs",
  municipalities: "municipios",
  minValue: "valor_minimo",
  maxValue: "valor_maximo",
  whatsAppActive: "whatsapp_ativo",
  whatsAppPhone: "whatsapp_numero",
  whatsAppMinScore: "whatsapp_score_minimo",
  dailyDigest: "resumo_diario",
  immediateDispensas: "alerta_dispensas",
} as const;

export interface PerfisMonitoramentoScreenProps {
  profile: MonitoringProfileValues;
  alerts: WhatsAppAlertValues;
  availableUfs: string[];
  minScoreOptions: SelectOption[];
  preview: WhatsAppPreview | null;
  saveAction: FormAction;
  sendTestAlertAction: FormAction;
  deleteProfileAction?: FormAction;
  canDeleteProfile?: boolean;
  newProfileHref: string;
  newProfileLabel?: string;
  quotaBadgeLabel?: string;
  saveStatusMessage?: string | null;
  testAlertStatusMessage?: string | null;
}

const inputClasses =
  "w-full min-w-0 rounded border border-light-outline-variant bg-light-surface px-3.5 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:outline-none focus:ring-2 focus:ring-light-primary/20 transition-colors duration-state-change";

const F = MONITORING_PROFILE_FORM_FIELDS;

export function PerfisMonitoramentoScreen({
  profile,
  alerts,
  availableUfs,
  minScoreOptions,
  preview,
  saveAction,
  sendTestAlertAction,
  deleteProfileAction,
  canDeleteProfile,
  newProfileHref,
  newProfileLabel = "+ Novo Perfil",
  quotaBadgeLabel,
  saveStatusMessage,
  testAlertStatusMessage,
}: PerfisMonitoramentoScreenProps) {
  const isTestWarningOrError =
    Boolean(testAlertStatusMessage) &&
    (testAlertStatusMessage!.toLowerCase().includes("simulado") ||
      testAlertStatusMessage!.toLowerCase().includes("falha") ||
      testAlertStatusMessage!.toLowerCase().includes("informe"));

  return (
    <>
      {/* Cabeçalho */}
      <header className="flex flex-col gap-gutter-md sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-col gap-gutter-xs">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              Perfis de Monitoramento
            </h1>
            {quotaBadgeLabel ? (
              <span className="rounded-full border border-blue-200 bg-blue-50 px-3 py-0.5 text-xs font-semibold text-blue-800">
                {quotaBadgeLabel}
              </span>
            ) : null}
          </div>
          <p className="text-pretty font-body text-body-md text-light-on-surface-variant">
            Defina exatamente o que o radar deve buscar e enviar no seu WhatsApp
          </p>
        </div>

        <Link
          href={newProfileHref}
          className={cx(
            primaryButtonClasses,
            "w-full shrink-0 gap-gutter-xs px-5 py-2.5 text-label-lg sm:w-auto",
          )}
        >
          {newProfileLabel}
        </Link>
      </header>

      {/* Dica rápida em telas mobile/tablet */}
      <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 lg:hidden">
        Configure as palavras-chave abaixo e role até o final para ativar ou testar seu WhatsApp.
      </p>

      {/* Formulário único em 2 colunas (7/12 + 5/12) */}
      <form action={saveAction} className="grid grid-cols-1 items-start gap-gutter-lg lg:grid-cols-12">
        {profile.id ? <input type="hidden" name={F.id} value={profile.id} /> : null}

        {/* Coluna Esquerda — Configuração do Perfil Ativo */}
        <section
          aria-label="Configuração do Perfil Ativo"
          className="flex min-w-0 flex-col gap-gutter-lg rounded border border-light-outline-subtle bg-light-surface p-gutter-md sm:p-gutter-lg lg:col-span-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-gutter-md border-b border-light-outline-subtle pb-gutter-md">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Configuração do Perfil Ativo
            </h2>
            <ToggleSwitch name={F.active} label="Monitoramento Ativo" defaultChecked={profile.active} />
          </div>

          <label className="flex w-full min-w-0 flex-col gap-1.5">
            <span className="font-label text-label-lg text-light-on-surface">Nome do Perfil</span>
            <input
              type="text"
              name={F.name}
              defaultValue={profile.name}
              required
              maxLength={120}
              className={cx(inputClasses, "py-2.5")}
            />
          </label>

          <KeywordChipsField
            name={F.positiveKeywords}
            label="Palavras-chave Positivas"
            placeholder="Digite uma palavra-chave e pressione Enter..."
            defaultValues={profile.positiveKeywords}
            tone="positive"
          />

          <KeywordChipsField
            name={F.negativeKeywords}
            label="Palavras-chave Negativas (Excluir)"
            placeholder="Termos para ignorar automaticamente..."
            defaultValues={profile.negativeKeywords}
            tone="negative"
          />

          <div className="flex min-w-0 flex-col gap-gutter-md border-t border-light-outline-subtle pt-gutter-md">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <span className="font-label text-label-lg text-light-on-surface">
                Abrangência Geográfica
              </span>
              <ToggleSwitch
                name={F.nationwide}
                label="Monitorar todo o Brasil (Nacional)"
                defaultChecked={profile.nationwide}
                labelVariant="muted"
              />
            </div>

            <UfMultiSelect name={F.ufs} options={availableUfs} defaultSelected={profile.ufs} />

            <label className="flex w-full min-w-0 flex-col gap-1.5">
              <span className="font-body text-body-sm text-light-on-surface-variant">
                Municípios específicos (IBGE)
              </span>
              <input
                type="text"
                name={F.municipalities}
                defaultValue={profile.municipalities}
                placeholder="Opcional: ex. 3549805, 3532603..."
                className={cx(inputClasses, "py-2")}
              />
            </label>
          </div>

          <div className="flex min-w-0 flex-col gap-gutter-sm border-t border-light-outline-subtle pt-gutter-md">
            <span className="font-label text-label-lg text-light-on-surface">
              Faixa de Valor Estimado
            </span>
            <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
              <label className="flex min-w-0 flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface-variant">
                  Valor Mínimo R$
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  name={F.minValue}
                  defaultValue={profile.minValue}
                  className={cx(inputClasses, "py-2 tabular-nums")}
                />
              </label>
              <label className="flex min-w-0 flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface-variant">
                  Valor Máximo R$
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  name={F.maxValue}
                  defaultValue={profile.maxValue}
                  className={cx(inputClasses, "py-2 tabular-nums")}
                />
              </label>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-gutter-md border-t border-light-outline-subtle pt-gutter-md">
            {saveStatusMessage ? (
              <span role="status" className="min-w-0 break-words font-body text-body-sm text-success">
                {saveStatusMessage}
              </span>
            ) : null}
            <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:ml-auto sm:w-auto">
              {profile.id && canDeleteProfile && deleteProfileAction ? (
                <button
                  type="submit"
                  formAction={deleteProfileAction}
                  formNoValidate
                  className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                >
                  Excluir Radar
                </button>
              ) : null}
              <button
                type="submit"
                className={cx(primaryButtonClasses, "w-full px-5 py-2.5 text-label-lg sm:w-auto")}
              >
                Salvar Alterações do Perfil
              </button>
            </div>
          </div>
        </section>

        {/* Coluna Direita — Alertas no WhatsApp */}
        <aside
          aria-label="Alertas no WhatsApp"
          className="flex min-w-0 flex-col gap-gutter-lg rounded border border-light-outline-subtle bg-light-surface p-gutter-md sm:p-gutter-lg lg:col-span-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-subtle pb-gutter-md">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Alertas no WhatsApp
            </h2>
            <span
              className={cx(
                "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1",
                alerts.channelActive
                  ? "bg-success-container text-on-success-container"
                  : "bg-light-surface-container text-light-on-surface-variant",
              )}
            >
              <span
                className={cx(
                  "h-2 w-2 rounded-full",
                  alerts.channelActive ? "bg-success" : "bg-light-outline",
                )}
                aria-hidden="true"
              />
              <span className="font-label text-label-md">
                {alerts.channelActive ? "Canal WhatsApp Ativo" : "WhatsApp Pausado"}
              </span>
            </span>
          </div>

          <div className="rounded border border-light-outline-subtle bg-light-surface-container-low p-3">
            <ToggleSwitch
              name={F.whatsAppActive}
              label="Receber alertas no WhatsApp"
              defaultChecked={alerts.channelActive}
              layout="end"
              labelVariant="body"
            />
            <p className="mt-1 font-body text-body-sm text-light-on-surface-variant">
              Desative se quiser acompanhar os editais apenas pelo painel sem receber mensagens no celular.
            </p>
          </div>

          <label className="flex w-full min-w-0 flex-col gap-1.5">
            <span className="font-label text-label-lg text-light-on-surface">
              Número de WhatsApp para Alertas
            </span>
            <input
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              name={F.whatsAppPhone}
              defaultValue={alerts.phone}
              placeholder="+55 (00) 00000-0000"
              className={cx(inputClasses, "py-2.5 tabular-nums")}
            />
          </label>

          <label className="flex w-full min-w-0 flex-col gap-1.5">
            <span className="font-label text-label-lg text-light-on-surface">
              Score Mínimo para Envio Automático
            </span>
            <select
              name={F.whatsAppMinScore}
              defaultValue={alerts.minScore}
              className="select-chevron w-full min-w-0 rounded border border-light-outline-variant bg-light-surface py-2.5 pr-9 pl-3.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none focus:ring-2 focus:ring-light-primary/20"
            >
              {minScoreOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <div className="flex flex-col gap-gutter-md border-t border-light-outline-subtle pt-gutter-sm">
            <ToggleSwitch
              name={F.dailyDigest}
              label="Enviar resumo diário às 08h00"
              defaultChecked={alerts.dailyDigest}
              layout="end"
              labelVariant="body"
            />
            <ToggleSwitch
              name={F.immediateDispensas}
              label="Alertas imediatos para Dispensas"
              defaultChecked={alerts.immediateDispensas}
              layout="end"
              labelVariant="body"
            />
          </div>

          {preview ? (
            <div className="flex min-w-0 flex-col gap-gutter-sm border-t border-light-outline-subtle pt-gutter-md">
              <span className="font-label text-label-md text-light-outline">
                Prévia da mensagem no celular
              </span>
              <div className="min-w-0 rounded border border-light-outline-subtle bg-light-surface-container-low p-gutter-md">
                <div className="flex min-w-0 flex-col gap-gutter-xs rounded border border-success/20 bg-success-container/40 p-3.5 text-light-on-surface">
                  <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                    <span className="font-label text-label-md text-on-success-container">
                      {preview.headerLabel}
                    </span>
                    <span className="font-label text-label-md text-light-on-surface-variant tabular-nums">
                      {preview.timeLabel}
                    </span>
                  </div>
                  <p className="break-words font-body text-body-sm text-light-on-surface">
                    <strong>{preview.orgaoLabel}</strong> • Valor:{" "}
                    <span className="tabular-nums">{preview.valueLabel}</span>
                  </p>
                  <p className="break-words text-pretty font-body text-body-sm text-light-on-surface-variant">
                    {preview.summary}
                  </p>
                  <span className="break-all pt-1 font-label text-label-md text-light-primary">
                    {preview.linkLabel}
                  </span>
                </div>
              </div>
            </div>
          ) : null}

          <div className="flex flex-col gap-gutter-xs">
            <button
              type="submit"
              formAction={sendTestAlertAction}
              className={cx(secondaryButtonClasses, "w-full px-4 py-2.5 text-label-lg")}
            >
              <MaterialIcon name="send" className="text-[18px] text-success" />
              <span>Enviar Alerta de Teste</span>
            </button>
            {testAlertStatusMessage ? (
              <div
                role="status"
                className={cx(
                  "mt-1 rounded-lg border px-3 py-2 text-xs leading-relaxed",
                  isTestWarningOrError
                    ? "border-amber-200 bg-amber-50 text-amber-900"
                    : "border-emerald-200 bg-emerald-50 text-emerald-800",
                )}
              >
                {testAlertStatusMessage}
              </div>
            ) : null}
          </div>
        </aside>
      </form>
    </>
  );
}