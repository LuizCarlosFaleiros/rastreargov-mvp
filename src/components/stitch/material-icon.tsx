import type { CSSProperties } from "react";
import { cx } from "./utils";

export interface MaterialIconProps {
  /** Nome do ícone Material Symbols Outlined (ex.: "radar"). */
  name: string;
  /** Usa a variação preenchida (FILL 1). */
  filled?: boolean;
  className?: string;
}

const FILLED_STYLE: CSSProperties = { fontVariationSettings: "'FILL' 1" };

/** Ícone decorativo (aria-hidden). Para ícones com significado, rotule o elemento pai. */
export function MaterialIcon({ name, filled = false, className }: MaterialIconProps) {
  return (
    <span
      aria-hidden="true"
      className={cx("stitch-icon", className)}
      style={filled ? FILLED_STYLE : undefined}
    >
      {name}
    </span>
  );
}
