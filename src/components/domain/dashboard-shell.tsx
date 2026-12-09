import type { ReactNode } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/stitch/app-shell';
import { ReferralBanner } from '@/components/domain/referral-banner';
import type { AuthContext } from '@/lib/supabase/auth';
import {
  DEFAULT_NAV_ITEMS,
  formatarCnpj,
  formatarDataCurtaBR,
  montarShellAccount,
  rotuloPlano,
} from '@/lib/format';
import { logoutAction } from '@/actions/auth';

interface DashboardShellProps {
  auth: AuthContext;
  activeKey: 'oportunidades' | 'perfis' | 'assinatura';
  children: ReactNode;
}

export function DashboardShell({ auth, activeKey, children }: DashboardShellProps) {
  const nomeEmpresa = auth.empresa.nomeFantasia || auth.empresa.razaoSocial;
  const primeiroNome = auth.nome.trim().split(/\s+/)[0] || auth.nome;

  let badgeStatus = '';
  let badgeClass = 'bg-slate-100 text-slate-700 border-slate-200';

  if (auth.isSuperAdmin) {
    badgeStatus = 'Super Admin • Acesso Vitalício';
    badgeClass = 'bg-blue-50 text-blue-800 border-blue-200';
  } else if (auth.empresa.statusAssinatura === 'trial') {
    if (auth.acessoBloqueado) {
      badgeStatus = 'Período de teste encerrado';
      badgeClass = 'bg-red-50 text-red-700 border-red-200';
    } else {
      const dias = auth.diasRestantesTrial;
      badgeStatus =
        dias !== null
          ? `Teste grátis • ${dias} ${dias === 1 ? 'dia restante' : 'dias restantes'}`
          : 'Teste grátis ativo';
      badgeClass = 'bg-amber-50 text-amber-900 border-amber-200';
    }
  } else if (auth.empresa.statusAssinatura === 'ativa') {
    const validade = auth.empresa.assinaturaValidaAte
      ? ` • Válido até ${formatarDataCurtaBR(auth.empresa.assinaturaValidaAte)}`
      : ' • Renovação automática';
    badgeStatus = `${rotuloPlano(auth.empresa.plano)} Ativo${validade}`;
    badgeClass = 'bg-emerald-50 text-emerald-800 border-emerald-200';
  } else {
    badgeStatus = 'Assinatura pendente';
    badgeClass = 'bg-red-50 text-red-700 border-red-200';
  }

  const appBaseUrl = (process.env.NEXT_PUBLIC_APP_URL || 'https://rastreargov-mvp.vercel.app').replace(
    /\/$/,
    ''
  );
  const refCodigo = auth.empresa.cnpj
    ? auth.empresa.cnpj.replace(/\D/g, '')
    : auth.tenantId.slice(0, 8);
  const referralUrl = `${appBaseUrl}/cadastro?ref=${refCodigo}`;

  return (
    <AppShell
      navItems={DEFAULT_NAV_ITEMS}
      activeKey={activeKey}
      account={montarShellAccount(auth)}
      homeHref="/dashboard"
      logoutAction={logoutAction}
    >
      {/* 1. Barra institucional persistente: Empresa, CNPJ, Usuário e Status */}
      <div className="mb-3 flex flex-col gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="truncate text-sm font-semibold text-slate-900">{nomeEmpresa}</span>
            {auth.empresa.cnpj ? (
              <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600">
                CNPJ {formatarCnpj(auth.empresa.cnpj)}
              </span>
            ) : null}
          </div>
          <p className="mt-0.5 truncate text-xs text-slate-500">
            Olá, <strong className="font-medium text-slate-700">{primeiroNome}</strong> ({auth.email})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${badgeClass}`}
          >
            {badgeStatus}
          </span>

          {auth.isSuperAdmin ? (
            <>
              <Link
                href="/admin"
                className="inline-flex items-center rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-800"
              >
                Painel Admin →
              </Link>
              <Link
                href="/assinatura"
                className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
              >
                Simular Checkout
              </Link>
            </>
          ) : (
            <Link
              href="/assinatura"
              className="inline-flex items-center rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
            >
              Planos e Vencimentos →
            </Link>
          )}
        </div>
      </div>

      {/* 2. Barra fixa de indicação logo abaixo dos dados do perfil */}
      {!auth.acessoBloqueado ? (
        <ReferralBanner referralUrl={referralUrl} empresaNome={nomeEmpresa} />
      ) : null}

      {children}
    </AppShell>
  );
}