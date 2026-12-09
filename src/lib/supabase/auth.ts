import { redirect } from 'next/navigation';
import { createClient } from './server';

export interface AuthContext {
  authUserId: string;
  usuarioId: string;
  tenantId: string;
  nome: string;
  email: string;
  role: 'owner' | 'admin' | 'operador';
  isSuperAdmin: boolean;
  acessoBloqueado: boolean;
  diasRestantesTrial: number | null;
  empresa: {
    cnpj: string | null;
    razaoSocial: string;
    nomeFantasia: string | null;
    plano: 'regional' | 'pro_nacional' | 'corporativo';
    statusAssinatura: 'trial' | 'ativa' | 'inadimplente' | 'cancelada';
    trialAte: string | null;
    assinaturaValidaAte: string | null;
  };
}

interface UsuarioTenantRow {
  id: string;
  tenant_id: string;
  nome: string;
  email: string;
  role: 'owner' | 'admin' | 'operador';
  tenants:
    | {
        cnpj: string | null;
        razao_social: string;
        nome_fantasia: string | null;
        plano: 'regional' | 'pro_nacional' | 'corporativo';
        status_assinatura: 'trial' | 'ativa' | 'inadimplente' | 'cancelada';
        trial_ate: string | null;
        assinatura_valida_ate: string | null;
      }
    | Array<{
        cnpj: string | null;
        razao_social: string;
        nome_fantasia: string | null;
        plano: 'regional' | 'pro_nacional' | 'corporativo';
        status_assinatura: 'trial' | 'ativa' | 'inadimplente' | 'cancelada';
        trial_ate: string | null;
        assinatura_valida_ate: string | null;
      }>
    | null;
}

function verificarSuperAdmin(email: string): boolean {
  const lista = (process.env.SUPER_ADMIN_EMAILS ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return lista.includes(email.trim().toLowerCase());
}

export async function requireAuthContext(): Promise<AuthContext> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect('/login');
  }

  const { data, error } = await supabase
    .from('usuarios')
    .select(
      'id, tenant_id, nome, email, role, tenants(cnpj, razao_social, nome_fantasia, plano, status_assinatura, trial_ate, assinatura_valida_ate)'
    )
    .eq('auth_user_id', user.id)
    .eq('ativo', true)
    .single();

  if (error || !data) {
    redirect('/login?erro=sem_vinculo');
  }

  const row = data as unknown as UsuarioTenantRow;
  const tenant = Array.isArray(row.tenants) ? row.tenants[0] : row.tenants;

  if (!tenant) {
    redirect('/login?erro=tenant_invalido');
  }

  const isSuperAdmin = verificarSuperAdmin(row.email);
  const agoraMs = Date.now();
  const trialAteMs = tenant.trial_ate ? new Date(tenant.trial_ate).getTime() : null;

  let diasRestantesTrial: number | null = null;
  if (tenant.status_assinatura === 'trial' && trialAteMs !== null) {
    diasRestantesTrial = Math.max(0, Math.ceil((trialAteMs - agoraMs) / (1000 * 60 * 60 * 24)));
  }

  const trialVencido =
    tenant.status_assinatura === 'trial' && trialAteMs !== null && agoraMs > trialAteMs;

  const acessoBloqueado =
    !isSuperAdmin &&
    (tenant.status_assinatura === 'inadimplente' ||
      tenant.status_assinatura === 'cancelada' ||
      trialVencido);

  return {
    authUserId: user.id,
    usuarioId: row.id,
    tenantId: row.tenant_id,
    nome: row.nome,
    email: row.email,
    role: row.role,
    isSuperAdmin,
    acessoBloqueado,
    diasRestantesTrial,
    empresa: {
      cnpj: tenant.cnpj ?? null,
      razaoSocial: tenant.razao_social,
      nomeFantasia: tenant.nome_fantasia,
      plano: tenant.plano,
      statusAssinatura: tenant.status_assinatura,
      trialAte: tenant.trial_ate,
      assinaturaValidaAte: tenant.assinatura_valida_ate ?? null,
    },
  };
}

export async function requireSuperAdminContext(): Promise<AuthContext> {
  const auth = await requireAuthContext();
  if (!auth.isSuperAdmin) {
    redirect('/dashboard');
  }
  return auth;
}