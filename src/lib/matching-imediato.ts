import { createClient as createAdminClient } from '@supabase/supabase-js';

interface PerfilRow {
  id: string;
  tenant_id: string;
  ativo: boolean;
  palavras_positivas: string[] | null;
  palavras_negativas: string[] | null;
  ufs: string[] | null;
  codigos_ibge: string[] | null;
  valor_minimo: number | null;
  valor_maximo: number | null;
}

interface OportunidadeRow {
  id: string;
  uf: string;
  codigo_municipio_ibge: string | null;
  objeto_bruto: string;
  valor_estimado: number | null;
  valor_sigiloso: boolean;
}

function normalizarTexto(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export async function executarMatchingImediatoPerfil(params: {
  tenantId: string;
  perfilId: string;
  limite?: number;
}): Promise<{ inseridos: number }> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceKey) {
    return { inseridos: 0 };
  }

  const admin = createAdminClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: perfilData } = await admin
    .from('perfis_monitoramento')
    .select(
      'id, tenant_id, ativo, palavras_positivas, palavras_negativas, ufs, codigos_ibge, valor_minimo, valor_maximo'
    )
    .eq('id', params.perfilId)
    .eq('tenant_id', params.tenantId)
    .maybeSingle();

  const perfil = perfilData as PerfilRow | null;
  if (!perfil || !perfil.ativo) {
    return { inseridos: 0 };
  }

  const limite = params.limite ?? 30;
  const positivas = (perfil.palavras_positivas ?? [])
    .map((p) => normalizarTexto(p))
    .filter((p) => p.length >= 2);
  const negativas = (perfil.palavras_negativas ?? [])
    .map((p) => normalizarTexto(p))
    .filter((p) => p.length >= 2);
  const ufs = (perfil.ufs ?? []).map((u) => u.trim().toUpperCase()).filter(Boolean);
  const ibges = (perfil.codigos_ibge ?? []).map((c) => c.trim()).filter(Boolean);

  const candidatosMap = new Map<string, number>();

  // 1. Aproveita o pré-filtro SQL nativo do banco (português)
  try {
    const { data: rpcRows } = await admin.rpc('buscar_oportunidades_candidatas', {
      p_perfil_id: perfil.id,
      p_limite: limite,
    });

    if (Array.isArray(rpcRows)) {
      for (const row of rpcRows as Array<{ id?: string; objeto_bruto?: string }>) {
        if (!row.id) continue;
        const objNorm = normalizarTexto(String(row.objeto_bruto ?? ''));
        const hits = positivas.filter((p) => p !== 'licitacao' && objNorm.includes(p)).length;
        const score = hits >= 3 ? 92 : hits === 2 ? 84 : hits === 1 ? 76 : 68;
        candidatosMap.set(row.id, score);
      }
    }
  } catch {
    // Segue para a busca complementar abaixo
  }

  // 2. Complementa com busca normalizada sem acentos (cobre termos extraídos do CNAE sem acento)
  const agoraIso = new Date().toISOString();
  let query = admin
    .from('oportunidades')
    .select('id, uf, codigo_municipio_ibge, objeto_bruto, valor_estimado, valor_sigiloso')
    .or(`data_encerramento.is.null,data_encerramento.gte.${agoraIso}`)
    .order('coletado_em', { ascending: false })
    .limit(250);

  if (ufs.length > 0) {
    query = query.in('uf', ufs);
  }

  const { data: opsData } = await query;
  const oportunidades = (opsData ?? []) as OportunidadeRow[];

  const apenasFallbackGenerico =
    positivas.length === 0 || (positivas.length === 1 && positivas[0] === 'licitacao');

  for (const op of oportunidades) {
    if (candidatosMap.size >= limite && !candidatosMap.has(op.id)) continue;

    if (ibges.length > 0 && (!op.codigo_municipio_ibge || !ibges.includes(op.codigo_municipio_ibge))) {
      continue;
    }

    if (!op.valor_sigiloso && op.valor_estimado !== null) {
      const val = Number(op.valor_estimado);
      if (perfil.valor_minimo !== null && val < Number(perfil.valor_minimo)) continue;
      if (perfil.valor_maximo !== null && val > Number(perfil.valor_maximo)) continue;
    }

    const textoNorm = normalizarTexto(op.objeto_bruto || '');

    if (negativas.some((neg) => textoNorm.includes(neg))) {
      continue;
    }

    if (apenasFallbackGenerico) {
      if (!candidatosMap.has(op.id)) {
        candidatosMap.set(op.id, 65);
      }
      continue;
    }

    const termosEspecificos = positivas.filter((p) => p !== 'licitacao');
    const acertos = termosEspecificos.filter((pos) => textoNorm.includes(pos)).length;

    if (acertos > 0) {
      const score = acertos >= 3 ? 92 : acertos === 2 ? 84 : 76;
      const anterior = candidatosMap.get(op.id) ?? 0;
      if (score > anterior) {
        candidatosMap.set(op.id, score);
      }
    }
  }

  if (candidatosMap.size === 0) {
    return { inseridos: 0 };
  }

  const registros = Array.from(candidatosMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limite)
    .map(([oportunidadeId, score]) => ({
      tenant_id: perfil.tenant_id,
      oportunidade_id: oportunidadeId,
      perfil_id: perfil.id,
      resumo_ia_json: null,
      score_aderencia: score,
      confianca_extracao: null,
      status_funil: 'novo',
    }));

  // ignoreDuplicates: true preserva resumos de IA e status do funil de matches já existentes
  const { error } = await admin.from('matches_oportunidades').upsert(registros, {
    onConflict: 'tenant_id,oportunidade_id',
    ignoreDuplicates: true,
  });

  if (error) {
    console.error('[Matching Imediato] Erro ao gravar matches:', error.message);
    return { inseridos: 0 };
  }

  return { inseridos: registros.length };
}