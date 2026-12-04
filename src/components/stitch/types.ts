/**
 * Tipos compartilhados dos componentes apresentacionais importados do Google Stitch.
 *
 * Regra: nada aqui conhece Supabase, tenant ou schemas de banco. As páginas
 * (Server Components) buscam/validam os dados e entregam apenas valores prontos
 * para exibição (strings já formatadas, números de score, hrefs e Server Actions).
 */

/** Valor aceito pelo atributo `action`/`formAction` (URL ou Server Action). */
export type FormAction = string | ((formData: FormData) => void | Promise<void>);

export interface SelectOption {
  value: string;
  label: string;
}

/** Mensagem de feedback exibida inline (ex.: resultado de uma Server Action). */
export interface FeedbackMessage {
  tone: "info" | "success" | "error";
  message: string;
}

/** Item de navegação da sidebar do painel. */
export interface NavItem {
  /** Identificador estável usado para marcar o item ativo. */
  key: string;
  label: string;
  href: string;
  /** Nome do ícone Material Symbols (ex.: "radar", "tune"). */
  icon: string;
}

/** Dados exibidos no rodapé da sidebar (empresa/conta logada). */
export interface ShellAccount {
  name: string;
  /** Iniciais exibidas no avatar (ex.: "PS"). */
  initials: string;
  /** Rótulo do plano (ex.: "Plano Pro"). Omitir para esconder o badge. */
  planLabel?: string;
}

/** Exigência crítica detectada no edital (tag âmbar). */
export interface CriticalRequirement {
  label: string;
  /** Ícone Material Symbols. Padrão: "warning". */
  icon?: string;
}
