import type { ReactNode } from "react";
import { AppSidebar, type AppSidebarProps } from "./app-sidebar";

export interface AppShellProps extends AppSidebarProps {
  children: ReactNode;
}

/**
 * Estrutura comum das telas autenticadas (Oportunidades, Detalhe e Perfis):
 * sidebar fixa à esquerda + área principal com largura máxima.
 */
export function AppShell({ children, ...sidebarProps }: AppShellProps) {
  return (
    <div className="flex min-h-screen w-full flex-col overflow-x-clip bg-light-surface-container-low font-body text-light-on-surface antialiased lg:flex-row">
      <AppSidebar {...sidebarProps} />
      <main className="mx-auto flex w-full min-w-0 max-w-6xl flex-1 flex-col gap-gutter-lg px-gutter-md py-gutter-lg lg:px-gutter-xl lg:py-gutter-xl">
        {children}
      </main>
    </div>
  );
}