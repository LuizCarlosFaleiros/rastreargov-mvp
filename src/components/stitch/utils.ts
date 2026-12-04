/** Concatena classes condicionalmente (substitui `clsx` sem nova dependência). */
export function cx(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

/** Score a partir do qual o badge de aderência fica verde (alta aderência). */
export const HIGH_SCORE_THRESHOLD = 80;

/** Classes do badge de aderência conforme o score (0–100). */
export function scoreBadgeClasses(scorePercent: number): string {
  return scorePercent >= HIGH_SCORE_THRESHOLD
    ? "bg-success-container text-on-success-container"
    : "bg-light-primary-container text-light-on-primary-container";
}

/** Classes compartilhadas de campos de formulário do design Stitch. */
export const fieldClasses =
  "w-full rounded border border-light-outline-variant bg-light-surface font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:outline-none focus:ring-2 focus:ring-light-primary/20 transition-colors duration-state-change ease-state-change";

/** Botão primário (azul institucional). */
export const primaryButtonClasses =
  "inline-flex items-center justify-center gap-gutter-sm rounded bg-light-primary hover:bg-light-primary-hover text-light-on-primary font-label transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/30 disabled:cursor-not-allowed disabled:opacity-60";

/** Botão secundário (contorno). */
export const secondaryButtonClasses =
  "inline-flex items-center justify-center gap-gutter-sm rounded border border-light-outline-variant bg-light-surface hover:bg-light-surface-container-low text-light-on-surface font-label transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/30 disabled:cursor-not-allowed disabled:opacity-60";
