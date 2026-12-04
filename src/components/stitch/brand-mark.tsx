import { cx } from "./utils";

export interface BrandMarkProps {
  className?: string;
  /** Espessura do traço (o Stitch usa 2 no login e 2.2 na sidebar). */
  strokeWidth?: number;
  /** Opacidade do círculo intermediário (0.7 no login, 0.75 na sidebar). */
  midRingOpacity?: number;
}

/** Símbolo de radar do RastrearGov. Herda a cor via `currentColor`. */
export function BrandMark({ className, strokeWidth = 2, midRingOpacity = 0.7 }: BrandMarkProps) {
  return (
    <svg
      className={cx("h-5 w-5", className)}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" opacity="0.35" />
      <circle cx="12" cy="12" r="5" opacity={midRingOpacity} />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
      <path d="M12 12L18.5 5.5" />
    </svg>
  );
}
