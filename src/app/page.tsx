import { LandingPage } from '@/components/domain/landing-page';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const supabase = await createClient();

  const [
    {
      data: { user },
    },
    { data: planos },
  ] = await Promise.all([
    supabase.auth.getUser(),
    supabase
      .from('planos_saas')
      .select('slug, nome, descricao, preco_mensal, limite_perfis')
      .eq('ativo', true)
      .order('ordem', { ascending: true }),
  ]);

  return <LandingPage isAuthenticated={Boolean(user)} planos={planos ?? undefined} />;
}