"use client";

import Link from "next/link";
import { useState } from "react";
import { BrandMark } from "./brand-mark";
import { MaterialIcon } from "./material-icon";
import type { FormAction, NavItem, ShellAccount } from "./types";
import { cx } from "./utils";

export interface AppSidebarProps {
  navItems: NavItem[];
  /** `key` do item de navegação ativo. */
  activeKey: string;
  account: ShellAccount;
  /** Destino do logo. */
  homeHref?: string;
  /** Server Action (POST) para encerrar a sessão. */
  logoutAction?: FormAction;
}

/** Sidebar fixa (240px) do painel, com menu colapsável no mobile. */
export function AppSidebar({
  navItems,
  activeKey,
  account,
  homeHref = "/",
  logoutAction,
}: AppSidebarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <aside className="flex w-full shrink-0 flex-col justify-between border-b border-light-outline-subtle bg-light-surface lg:sticky lg:top-0 lg:h-screen lg:w-[240px] lg:overflow-y-auto lg:border-r lg:border-b-0">
      <div className="flex flex-col">
        {/* Logo RastrearGov */}
        <div className="flex items-center justify-between border-b border-light-outline-subtle px-gutter-lg py-gutter-md">
          <Link href={homeHref} className="flex items-center gap-gutter-sm">
            <span className="flex h-8 w-8 items-center justify-center rounded bg-light-primary text-light-on-primary">
              <BrandMark className="h-4 w-4" strokeWidth={2.2} midRingOpacity={0.75} />
            </span>
            <span className="font-title text-title-md tracking-tight text-light-on-surface">
              RastrearGov
            </span>
          </Link>
          <button
            type="button"
            aria-label={mobileOpen ? "Fechar menu" : "Abrir menu"}
            aria-expanded={mobileOpen}
            aria-controls="stitch-sidebar-nav"
            onClick={() => setMobileOpen((open) => !open)}
            className="inline-flex items-center justify-center rounded p-1.5 text-light-on-surface-variant hover:bg-light-surface-container lg:hidden"
          >
            <MaterialIcon name={mobileOpen ? "close" : "menu"} className="text-[20px]" />
          </button>
        </div>

        {/* Menu de navegação */}
        <nav
          id="stitch-sidebar-nav"
          aria-label="Navegação principal"
          className={cx(mobileOpen ? "flex" : "hidden", "flex-col gap-gutter-xs p-gutter-sm lg:flex")}
        >
          {navItems.map((item) => {
            const active = item.key === activeKey;
            return (
              <Link
                key={item.key}
                href={item.href}
                aria-current={active ? "page" : undefined}
                onClick={() => setMobileOpen(false)}
                className={cx(
                  "flex items-center gap-gutter-sm rounded px-2.5 py-2 font-label text-body-sm transition-colors duration-state-change",
                  active
                    ? "bg-light-primary-container/60 text-light-on-primary-container"
                    : "text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface",
                )}
              >
                <MaterialIcon name={item.icon} filled={active} className="shrink-0 text-[18px]" />
                <span>{item.label}</span>
              </Link>
            );
          })}

          {logoutAction ? (
            <form
              action={logoutAction}
              className="mt-gutter-xs border-t border-light-outline-subtle pt-gutter-xs lg:hidden"
            >
              <button
                type="submit"
                className="flex w-full cursor-pointer items-center gap-gutter-sm rounded px-2.5 py-2 font-label text-body-sm text-light-on-surface-variant transition-colors duration-state-change hover:bg-light-surface-container-low hover:text-light-on-surface"
              >
                <MaterialIcon name="logout" className="shrink-0 text-[18px]" />
                <span>Sair</span>
              </button>
            </form>
          ) : null}
        </nav>
      </div>

      {/* Rodapé da sidebar (Desktop) */}
      <div className="hidden flex-col gap-gutter-sm border-t border-light-outline-subtle bg-light-surface-container-low/50 px-gutter-md py-gutter-md lg:flex">
        <div className="flex items-center justify-between gap-gutter-sm">
          <div className="flex min-w-0 items-center gap-gutter-sm">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-institutional font-label text-label-md text-on-institutional">
              {account.initials}
            </div>
            <div className="flex min-w-0 flex-col">
              <span className="truncate font-label text-label-lg text-light-on-surface">
                {account.name}
              </span>
            </div>
          </div>
          {account.planLabel ? (
            <span className="inline-flex shrink-0 items-center rounded bg-light-primary-container px-2 py-0.5 text-light-on-primary-container">
              <span className="font-label text-label-md">{account.planLabel}</span>
            </span>
          ) : null}
        </div>

        {logoutAction ? (
          <form action={logoutAction}>
            <button
              type="submit"
              className="flex w-full cursor-pointer items-center justify-center gap-gutter-xs rounded border border-light-outline-subtle bg-light-surface px-2.5 py-1.5 font-label text-body-sm text-light-on-surface-variant transition-colors duration-state-change hover:bg-light-surface-container hover:text-light-on-surface"
            >
              <MaterialIcon name="logout" className="shrink-0 text-[16px]" />
              <span>Sair da conta</span>
            </button>
          </form>
        ) : null}
      </div>
    </aside>
  );
}