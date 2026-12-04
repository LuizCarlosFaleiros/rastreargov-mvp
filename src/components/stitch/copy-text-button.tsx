"use client";

import { useEffect, useState } from "react";
import { MaterialIcon } from "./material-icon";

export interface CopyTextButtonProps {
  /** Texto copiado para a área de transferência. */
  text: string;
  label?: string;
  copiedLabel?: string;
}

/** Botão "Copiar texto" com confirmação temporária (estado puramente visual). */
export function CopyTextButton({
  text,
  label = "Copiar texto",
  copiedLabel = "Texto copiado",
}: CopyTextButtonProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  async function handleClick() {
    try {
      await navigator.clipboard.writeText(text.trim());
      setCopied(true);
    } catch {
      // Clipboard indisponível (contexto inseguro/permissão negada): mantém o rótulo original.
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className="inline-flex items-center gap-1.5 rounded border border-light-outline-variant bg-light-surface px-3 py-1.5 font-label text-label-md text-light-on-surface transition-colors duration-state-change hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/30"
    >
      <MaterialIcon name="content_copy" className="text-[16px] text-light-on-surface-variant" />
      <span aria-live="polite">{copied ? copiedLabel : label}</span>
    </button>
  );
}
