import type { ReactNode } from 'react';
import { AppShell } from '@/components/stitch/app-shell';
import type { AuthContext } from '@/lib/supabase/auth';
import { DEFAULT_NAV_ITEMS, montarShellAccount } from '@/lib/format';
import { logoutAction } from '@/actions/auth';

interface DashboardShellProps {
  auth: AuthContext;
  activeKey: 'oportunidades' | 'perfis';
  children: ReactNode;
}

export function DashboardShell({ auth, activeKey, children }: DashboardShellProps) {
  return (
    <AppShell
      navItems={DEFAULT_NAV_ITEMS}
      activeKey={activeKey}
      account={montarShellAccount(auth)}
      homeHref="/dashboard"
      logoutAction={logoutAction}
    >
      {children}
    </AppShell>
  );
}