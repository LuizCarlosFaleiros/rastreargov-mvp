"use client";

import type { ChangeEvent } from "react";
import type { SelectOption } from "./types";
import { cx } from "./utils";

export interface AutoSubmitSelectProps {
  name: string;
  options: SelectOption[];
  defaultValue?: string;
  "aria-label"?: string;
  className?: string;
  disabled?: boolean;
}

/**
 * `<select>` que envia o formulário pai ao mudar de valor (ex.: status no funil).
 * Deve ser usado dentro de um `<form action={...}>`; a lógica de persistência
 * fica inteiramente na Server Action recebida pela página.
 */
export function AutoSubmitSelect({ className, options, ...props }: AutoSubmitSelectProps) {
  function handleChange(event: ChangeEvent<HTMLSelectElement>) {
    event.currentTarget.form?.requestSubmit();
  }

  return (
    <select {...props} onChange={handleChange} className={cx("select-chevron", className)}>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
