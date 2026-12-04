import { cx } from "./utils";

export interface ToggleSwitchProps {
  /** Nome do campo enviado no FormData (valor "on" quando marcado). */
  name: string;
  label: string;
  defaultChecked?: boolean;
  disabled?: boolean;
  /** `start`: switch antes do texto. `end`: texto à esquerda e switch à direita (linha inteira). */
  layout?: "start" | "end";
  /** Estilo do texto: rótulo forte (label-lg), corpo (body-md) ou auxiliar (body-sm). */
  labelVariant?: "label" | "body" | "muted";
}

const LABEL_VARIANT_CLASSES: Record<NonNullable<ToggleSwitchProps["labelVariant"]>, string> = {
  label: "font-label text-label-lg text-light-on-surface",
  body: "font-body text-body-md text-light-on-surface",
  muted: "font-body text-body-sm text-light-on-surface-variant",
};

/** Switch acessível baseado em checkbox nativo (funciona sem JavaScript). */
export function ToggleSwitch({
  name,
  label,
  defaultChecked,
  disabled,
  layout = "start",
  labelVariant = "label",
}: ToggleSwitchProps) {
  const text = <span className={LABEL_VARIANT_CLASSES[labelVariant]}>{label}</span>;

  return (
    <label
      className={cx(
        "cursor-pointer",
        layout === "start"
          ? "inline-flex items-center gap-gutter-sm"
          : "flex items-center justify-between gap-gutter-md",
        disabled && "cursor-not-allowed opacity-60",
      )}
    >
      {layout === "end" && text}
      <input
        type="checkbox"
        name={name}
        defaultChecked={defaultChecked}
        disabled={disabled}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className="relative inline-flex h-5 w-9 shrink-0 items-center rounded-full bg-light-outline-variant transition-colors duration-state-change peer-checked:bg-light-primary peer-focus-visible:ring-2 peer-focus-visible:ring-light-primary/30 after:h-4 after:w-4 after:translate-x-0.5 after:rounded-full after:bg-light-surface after:transition-transform after:duration-state-change after:content-[''] peer-checked:after:translate-x-4"
      />
      {layout === "start" && text}
    </label>
  );
}
