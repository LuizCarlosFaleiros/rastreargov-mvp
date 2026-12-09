"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { BrandMark } from "./brand-mark";
import { MaterialIcon } from "./material-icon";
import type { FeedbackMessage, FormAction } from "./types";
import { cx, fieldClasses, primaryButtonClasses, secondaryButtonClasses } from "./utils";

/** Nomes dos campos enviados no FormData pelas actions de login. */
export const LOGIN_FORM_FIELDS = {
  email: "email",
  password: "password",
} as const;

export interface LoginScreenProps {
  /** Server Action de login com e-mail e senha. */
  loginAction: FormAction;
  /** Server Action para envio de link mágico (recebe o mesmo FormData, usa apenas o e-mail). */
  magicLinkAction: FormAction;
  /** Feedback inline (erro de credenciais, link enviado etc.). */
  feedback?: FeedbackMessage | null;
  /** E-mail pré-preenchido (ex.: após erro de validação). */
  defaultEmail?: string;
  forgotPasswordHref: string;
  requestAccessHref: string;
  requestAccessLabel?: string;
  /** Desabilita os botões durante o envio. */
  pending?: boolean;
}

const FEEDBACK_TONE_CLASSES: Record<FeedbackMessage["tone"], string> = {
  info: "border-light-primary/20 bg-light-primary-container/50 text-light-on-primary-container",
  success: "border-success/20 bg-success-container/60 text-on-success-container",
  error: "border-error/20 bg-error-container/60 text-on-error-container",
};

const DIFFERENTIALS = [
  { icon: "fact_check", label: "Resumo executivo por IA sem alucinação" },
  { icon: "notifications_active", label: "Alertas imediatos no WhatsApp" },
  { icon: "account_balance", label: "Integração oficial PNCP e portais municipais" },
] as const;

/** Tela "Login — RastrearGov" (Stitch). */
export function LoginScreen({
  loginAction,
  magicLinkAction,
  feedback,
  defaultEmail,
  forgotPasswordHref,
  requestAccessHref,
  requestAccessLabel = "Cadastre-se grátis",
  pending = false,
}: LoginScreenProps) {
  const [showPassword, setShowPassword] = useState(false);
  const formId = useId();
  const emailId = `${formId}-email`;
  const passwordId = `${formId}-password`;

  return (
    <main className="grid min-h-screen w-full grid-cols-1 bg-light-surface font-body text-light-on-surface antialiased lg:grid-cols-2">
      {/* Coluna Esquerda: Institucional */}
      <section
        aria-label="Sobre a plataforma RastrearGov"
        className="relative flex flex-col justify-between gap-gutter-xl overflow-hidden bg-linear-to-br from-institutional via-institutional to-institutional-end px-gutter-lg py-gutter-xl text-on-institutional lg:px-page-margin lg:py-page-margin"
      >
        <div className="bg-institutional-grid pointer-events-none absolute inset-0" aria-hidden="true" />

        {/* Topo: Logo minimalista */}
        <header className="relative z-10 flex items-center gap-gutter-sm">
          <Link href="/" className="flex items-center gap-gutter-sm">
            <div className="flex h-9 w-9 items-center justify-center rounded border border-on-institutional/20 bg-institutional-surface/70">
              <BrandMark className="h-5 w-5 text-on-institutional" />
            </div>
            <div className="flex flex-col">
              <span className="font-title text-title-md tracking-tight text-on-institutional">RastrearGov</span>
              <span className="font-label text-label-md text-institutional-subtle">
                Radar Inteligente de Licitações Municipais
              </span>
            </div>
          </Link>
        </header>

        {/* Centro: Título principal e diferenciais */}
        <div className="relative z-10 my-auto flex max-w-lg flex-col gap-gutter-xl py-gutter-lg">
          <h1 className="text-balance font-display text-display-lg-mobile text-on-institutional lg:text-display-lg">
            Monitore licitações e dispensas de SP e do Brasil sem perder tempo lendo editais
          </h1>

          <ul className="flex flex-col gap-gutter-md" aria-label="Diferenciais da plataforma">
            {DIFFERENTIALS.map((item) => (
              <li key={item.icon} className="flex items-center gap-gutter-md">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded border border-on-institutional/15 bg-institutional-surface/70 text-on-institutional">
                  <MaterialIcon name={item.icon} className="text-[20px]" />
                </div>
                <span className="text-pretty font-body text-body-lg text-institutional-muted">{item.label}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Rodapé discreto: Selo de conformidade */}
        <footer className="relative z-10 flex items-center justify-between gap-gutter-md border-t border-on-institutional/10 pt-gutter-md">
          <span className="inline-flex items-center gap-gutter-sm rounded border border-on-institutional/15 bg-institutional-surface/80 px-3 py-1.5 text-institutional-muted">
            <MaterialIcon name="verified_user" className="text-[16px] text-on-institutional" />
            <span className="font-label text-label-md">Conformidade Lei 14.133/2021</span>
          </span>
        </footer>
      </section>

      {/* Coluna Direita: Formulário de Login */}
      <section
        aria-label="Formulário de acesso"
        className="flex flex-col justify-between bg-light-surface px-gutter-lg py-gutter-xl lg:px-page-margin lg:py-page-margin"
      >
        <div className="hidden lg:block" aria-hidden="true" />

        <div className="mx-auto my-auto flex w-full max-w-md flex-col gap-gutter-lg">
          {/* Cabeçalho do formulário */}
          <div className="flex flex-col gap-gutter-xs">
            <h2 className="font-headline text-headline-lg text-light-on-surface">Acessar sua conta</h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Entre com suas credenciais corporativas
            </p>
          </div>

          {/* Feedback inline */}
          {feedback ? (
            <div
              role={feedback.tone === "error" ? "alert" : "status"}
              className={cx("rounded border px-gutter-md py-3", FEEDBACK_TONE_CLASSES[feedback.tone])}
            >
              <p className="font-body text-body-sm">{feedback.message}</p>
            </div>
          ) : null}

          {/* Formulário (validação feita no servidor com Zod) */}
          <form id={formId} action={loginAction} noValidate className="flex flex-col gap-gutter-md">
            <div className="flex w-full flex-col gap-1.5">
              <label htmlFor={emailId} className="font-label text-label-lg text-light-on-surface">
                E-mail corporativo
              </label>
              <input
                id={emailId}
                name={LOGIN_FORM_FIELDS.email}
                type="email"
                autoComplete="email"
                inputMode="email"
                placeholder="nome@empresa.com.br"
                defaultValue={defaultEmail}
                required
                className={cx(fieldClasses, "px-3.5 py-2.5")}
              />
            </div>

            <div className="flex w-full flex-col gap-1.5">
              <div className="flex items-center justify-between gap-gutter-sm">
                <label htmlFor={passwordId} className="font-label text-label-lg text-light-on-surface">
                  Senha
                </label>
                <Link
                  href={forgotPasswordHref}
                  className="font-label text-label-md text-light-primary transition-colors duration-state-change hover:text-light-primary-hover"
                >
                  Esqueci minha senha
                </Link>
              </div>
              <div className="relative flex items-center">
                <input
                  id={passwordId}
                  name={LOGIN_FORM_FIELDS.password}
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  required
                  className={cx(fieldClasses, "py-2.5 pr-10 pl-3.5")}
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                  aria-controls={passwordId}
                  onClick={() => setShowPassword((visible) => !visible)}
                  className="absolute right-2 inline-flex items-center justify-center rounded p-1.5 text-light-outline transition-colors duration-state-change ease-state-change hover:bg-light-surface-container hover:text-light-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/30"
                >
                  <MaterialIcon name={showPassword ? "visibility_off" : "visibility"} className="text-[20px]" />
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={pending}
              className={cx(
                primaryButtonClasses,
                "mt-1 w-full px-5 py-2.5 text-label-lg focus-visible:ring-offset-2",
              )}
            >
              Entrar no Painel
            </button>
          </form>

          {/* Divisor "ou" */}
          <div className="relative flex items-center py-1" role="separator">
            <div className="grow border-t border-light-outline-subtle" />
            <span className="mx-3 shrink-0 font-body text-body-sm text-light-outline">ou</span>
            <div className="grow border-t border-light-outline-subtle" />
          </div>

          {/* Botão secundário: Acesso rápido sem senha */}
          <button
            type="submit"
            form={formId}
            formAction={magicLinkAction}
            disabled={pending}
            className={cx(secondaryButtonClasses, "w-full px-5 py-2.5 text-label-lg focus-visible:ring-offset-2")}
          >
            <MaterialIcon name="mail" className="text-[18px] text-light-primary" />
            <span>Entrar com link por e-mail</span>
          </button>
        </div>

        {/* Rodapé de cadastro */}
        <footer className="mx-auto w-full max-w-md pt-gutter-xl text-center">
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Ainda não tem conta?{" "}
            <Link
              href={requestAccessHref}
              className="font-label text-label-lg text-light-primary transition-colors duration-state-change hover:text-light-primary-hover"
            >
              {requestAccessLabel}
            </Link>
          </p>
        </footer>
      </section>
    </main>
  );
}