import type { NavItem, ShellAccount } from '@/components/stitch/types';
import type { AuthContext } from '@/lib/supabase/auth';

export const DEFAULT_NAV_ITEMS: NavItem[] = [
  { key: 'oportunidades', label: 'Oportunidades', href: '/dashboard', icon: 'radar' },
  { key: 'perfis', label: 'Perfis de Monitoramento', href: '/perfis', icon: 'tune' },
  { key: 'assinatura', label: 'Planos e Assinatura', href: '/assinatura', icon: 'credit_card' },
];

export function formatarMoedaBRL(valor: number | null | undefined, sigiloso = false): string {
  if (sigiloso || valor === null || valor === undefined || Number.isNaN(Number(valor))) {
    return 'Valor Sigiloso';
  }
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(Number(valor));
}

export function formatarDataHoraBR(iso: string | null | undefined): string {
  if (!iso) return 'Não informado';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Não informado';

  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Sao_Paulo',
  }).format(date);
}

export function formatarDataCurtaBR(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';

  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'America/Sao_Paulo',
  }).format(date);
}

export function formatarCnpj(cnpj: string | null | undefined): string {
  if (!cnpj) return 'Não informado';
  const digitos = cnpj.replace(/\D/g, '').padStart(14, '0').slice(0, 14);
  return digitos.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
}

export function gerarIniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return 'RG';
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return `${partes[0][0]}${partes[partes.length - 1][0]}`.toUpperCase();
}

export function rotuloPlano(plano: AuthContext['empresa']['plano']): string {
  switch (plano) {
    case 'regional':
      return 'Plano Regional';
    case 'pro_nacional':
      return 'Plano Pro';
    case 'corporativo':
      return 'Plano Corporativo';
  }
}

export function montarShellAccount(auth: AuthContext): ShellAccount {
  const displayName = auth.empresa.nomeFantasia || auth.empresa.razaoSocial;
  return {
    name: displayName,
    initials: gerarIniciais(displayName),
    planLabel: auth.isSuperAdmin ? 'Super Admin • Ilimitado' : rotuloPlano(auth.empresa.plano),
  };
}

export function formatarNumeroProcesso(numero: string, ano: number): string {
  const limpo = numero.trim();
  return limpo.endsWith(`/${ano}`) ? limpo : `${limpo}/${ano}`;
}