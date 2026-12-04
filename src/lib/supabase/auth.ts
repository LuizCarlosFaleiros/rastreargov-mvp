import { redirect } from 'next/navigation';
import { createClient } from './server';

export interface AuthContext {
  authUserId: string;
  usuarioId: string;
  tenantId: string;
  nome: string;
  email: string;
  role: 'owner' | 'admin' | 'operador';
  empresa: {
    razaoSocial: string;
    nomeFantasia: string | null;
    plano: 'regional' | 'pro_nacional' | 'corporativo';
    statusAssinatura: 'trial' | 'ativa' | 'inadimplente' | 'cancelada';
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
        razao_social: string;
        nome_fantasia: string | null;
        plano: 'regional' | 'pro_nacional' | 'corporativo';
        status_assinatura: 'trial' | 'ativa' | 'inadimplente' | 'cancelada';
      }
    | Array<{
        razao_social: string;
        nome_fantasia: string | null;
        plano: 'regional' | 'pro_nacional' | 'corporativo';
        status_assinatura: 'trial' | 'ativa' | 'inadimplente' | 'cancelada';
      }>
    | null;
}

/**
 * Garante sessão válida no servidor e deriva o tenant_id exclusivamente via RLS.
 * Redireciona para /login se não autenticado ou sem vínculo ativo.
 */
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
      'id, tenant_id, nome, email, role, tenants(razao_social, nome_fantasia, plano, status_assinatura)'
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

  return {
    authUserId: user.id,
    usuarioId: row.id,
    tenantId: row.tenant_id,
    nome: row.nome,
    email: row.email,
    role: row.role,
    empresa: {
      razaoSocial: tenant.razao_social,
      nomeFantasia: tenant.nome_fantasia,
      plano: tenant.plano,
      statusAssinatura: tenant.status_assinatura,
    },
  };
}