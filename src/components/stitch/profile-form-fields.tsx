"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { MaterialIcon } from "./material-icon";
import { cx } from "./utils";

export interface KeywordChipsFieldProps {
  /** Nome do campo: cada palavra-chave é enviada como um valor repetido no FormData. */
  name: string;
  label: string;
  placeholder: string;
  defaultValues: string[];
  /** `positive`: chips azuis. `negative`: chips vermelhos (exclusão). */
  tone: "positive" | "negative";
  /** Limite de caracteres por palavra-chave (validação final ocorre no servidor). */
  maxLength?: number;
}

const CHIP_TONE_CLASSES: Record<KeywordChipsFieldProps["tone"], { chip: string; remove: string }> = {
  positive: {
    chip: "bg-light-primary-container text-light-on-primary-container",
    remove: "hover:bg-light-primary/10",
  },
  negative: {
    chip: "bg-error-container text-on-error-container",
    remove: "hover:bg-error/10",
  },
};

/** Campo de palavras-chave em chips (adicionar com Enter/botão, remover no "x"). */
export function KeywordChipsField({
  name,
  label,
  placeholder,
  defaultValues,
  tone,
  maxLength = 80,
}: KeywordChipsFieldProps) {
  const inputId = useId();
  const [keywords, setKeywords] = useState<string[]>(defaultValues);
  const [draft, setDraft] = useState("");
  const toneClasses = CHIP_TONE_CLASSES[tone];

  function addKeyword() {
    const value = draft.trim().replace(/\s+/g, " ");
    if (!value) return;
    setKeywords((current) =>
      current.some((keyword) => keyword.toLowerCase() === value.toLowerCase()) ? current : [...current, value],
    );
    setDraft("");
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      // Evita submeter o formulário inteiro ao confirmar uma palavra-chave.
      event.preventDefault();
      addKeyword();
    }
  }

  return (
    <div className="flex min-w-0 flex-col gap-gutter-sm">
      <label htmlFor={inputId} className="font-label text-label-lg text-light-on-surface">
        {label}
      </label>
      <div className="flex min-w-0 gap-gutter-sm">
        <input
          id={inputId}
          type="text"
          value={draft}
          maxLength={maxLength}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="min-w-0 flex-1 rounded border border-light-outline-variant bg-light-surface px-3.5 py-2 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:outline-none focus:ring-2 focus:ring-light-primary/20"
        />
        <button
          type="button"
          onClick={addKeyword}
          className="shrink-0 rounded border border-light-outline-variant bg-light-surface px-3.5 py-2 font-label text-label-md text-light-on-surface transition-colors duration-state-change hover:bg-light-surface-container-low"
        >
          Adicionar
        </button>
      </div>

      {keywords.length > 0 ? (
        <ul className="flex flex-wrap gap-gutter-sm pt-1" aria-label={label}>
          {keywords.map((keyword) => (
            <li
              key={keyword}
              className={cx(
                "inline-flex max-w-full items-center gap-1.5 rounded-full px-3 py-1",
                toneClasses.chip,
              )}
            >
              <input type="hidden" name={name} value={keyword} />
              <span className="break-words font-label text-label-md">{keyword}</span>
              <button
                type="button"
                aria-label={`Remover ${keyword}`}
                onClick={() => setKeywords((current) => current.filter((item) => item !== keyword))}
                className={cx("inline-flex shrink-0 items-center justify-center rounded-full p-0.5", toneClasses.remove)}
              >
                <MaterialIcon name="close" className="text-[14px]" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export interface UfMultiSelectProps {
  /** Nome do campo: cada UF selecionada é enviada como um valor repetido no FormData. */
  name: string;
  /** Siglas exibidas como pílulas (ex.: ["SP", "MG"]). */
  options: string[];
  defaultSelected: string[];
}

/** Seletor multi-UF em pílulas (aria-pressed). */
export function UfMultiSelect({ name, options, defaultSelected }: UfMultiSelectProps) {
  const [selected, setSelected] = useState<string[]>(defaultSelected);

  function toggle(uf: string) {
    setSelected((current) => (current.includes(uf) ? current.filter((item) => item !== uf) : [...current, uf]));
  }

  return (
    <div className="flex flex-wrap gap-gutter-sm" role="group" aria-label="Selecionar estados">
      {options.map((uf) => {
        const pressed = selected.includes(uf);
        return (
          <button
            key={uf}
            type="button"
            aria-pressed={pressed}
            onClick={() => toggle(uf)}
            className={cx(
              "rounded border px-3 py-1.5 font-label text-label-md transition-colors duration-state-change",
              pressed
                ? "border-light-primary bg-light-primary text-light-on-primary"
                : "border-light-outline-variant bg-light-surface text-light-on-surface-variant hover:bg-light-surface-container-low",
            )}
          >
            {uf}
          </button>
        );
      })}
      {selected.map((uf) => (
        <input key={uf} type="hidden" name={name} value={uf} />
      ))}
    </div>
  );
}