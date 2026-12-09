export interface DadosCnpjBrasilApi {
  cnpj: string;
  razaoSocial: string;
  nomeFantasia: string | null;
  uf: string;
  municipio: string;
  codigoMunicipioIbge: string | null;
  cnaePrincipalCodigo: string;
  cnaePrincipalDescricao: string;
  cnaesSecundariosDescricoes: string[];
  palavrasSugeridas: string[];
}

const STOPWORDS_CNAE = new Set([
  'comercio',
  'varejista',
  'atacadista',
  'servicos',
  'servico',
  'outras',
  'outros',
  'atividades',
  'atividade',
  'nao',
  'especificados',
  'especificadas',
  'anteriormente',
  'produtos',
  'produto',
  'artigos',
  'artigo',
  'geral',
  'exceto',
  'inclusive',
  'para',
  'com',
  'sem',
  'por',
  'das',
  'dos',
  'nas',
  'nos',
  'uma',
  'uns',
  'umas',
  'de',
  'da',
  'do',
  'em',
  'e',
  'ou',
  'a',
  'o',
  'as',
  'os',
]);

const DEFAULT_HEADERS = {
  'User-Agent': 'RastrearGov/1.0 (+https://rastreargov-mvp.vercel.app)',
  Accept: 'application/json',
};

export function limparCnpj(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 14);
}

export function formatarCnpj(raw: string): string {
  const d = limparCnpj(raw);
  if (d.length <= 2) return d;
  if (d.length <= 5) return `${d.slice(0, 2)}.${d.slice(2)}`;
  if (d.length <= 8) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5)}`;
  if (d.length <= 12) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8)}`;
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12, 14)}`;
}

export function validarCnpj(raw: string): boolean {
  const cnpj = limparCnpj(raw);
  if (cnpj.length !== 14) return false;
  if (/^(\d)\1{13}$/.test(cnpj)) return false;

  const calcularDigito = (base: string, pesos: number[]): number => {
    let soma = 0;
    for (let i = 0; i < pesos.length; i++) {
      soma += Number(base[i]) * pesos[i];
    }
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  };

  const d1 = calcularDigito(cnpj.slice(0, 12), [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const d2 = calcularDigito(cnpj.slice(0, 13), [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);

  return Number(cnpj[12]) === d1 && Number(cnpj[13]) === d2;
}

export function extrairPalavrasChaveCnae(descricoes: string[]): string[] {
  const termos = new Set<string>();

  for (const desc of descricoes) {
    const palavras = desc
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((p) => p.length >= 4 && !STOPWORDS_CNAE.has(p));

    for (const palavra of palavras) {
      termos.add(palavra);
      if (termos.size >= 8) break;
    }
    if (termos.size >= 8) break;
  }

  return Array.from(termos);
}

async function fetchJsonComTimeout(url: string, timeoutMs = 4500): Promise<unknown | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(url, {
      headers: DEFAULT_HEADERS,
      signal: controller.signal,
      cache: 'no-store',
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

function montarResultado(params: {
  cnpj: string;
  razaoSocial: string;
  nomeFantasia?: string | null;
  uf?: string | null;
  municipio?: string | null;
  codigoMunicipioIbge?: string | number | null;
  cnaePrincipalCodigo?: string | number | null;
  cnaePrincipalDescricao?: string | null;
  cnaesSecundariosDescricoes?: string[];
}): DadosCnpjBrasilApi | null {
  const razao = params.razaoSocial.trim();
  if (!razao) return null;

  const principalDesc = String(params.cnaePrincipalDescricao ?? '').trim();
  const secundariasDesc = (params.cnaesSecundariosDescricoes ?? [])
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 4);

  const ufLimpa = String(params.uf ?? 'SP')
    .trim()
    .toUpperCase()
    .slice(0, 2);

  return {
    cnpj: params.cnpj,
    razaoSocial: razao,
    nomeFantasia: String(params.nomeFantasia ?? '').trim() || null,
    uf: /^[A-Z]{2}$/.test(ufLimpa) ? ufLimpa : 'SP',
    municipio: String(params.municipio ?? '').trim(),
    codigoMunicipioIbge: params.codigoMunicipioIbge
      ? String(params.codigoMunicipioIbge).replace(/\D/g, '').padStart(7, '0')
      : null,
    cnaePrincipalCodigo: params.cnaePrincipalCodigo ? String(params.cnaePrincipalCodigo) : '',
    cnaePrincipalDescricao: principalDesc,
    cnaesSecundariosDescricoes: secundariasDesc,
    palavrasSugeridas: extrairPalavrasChaveCnae([principalDesc, ...secundariasDesc]),
  };
}

/** Provedores 1 e 2: BrasilAPI e Minha Receita (mesmo formato da base RFB) */
async function consultarFormatoBrasilApi(
  url: string,
  cnpj: string
): Promise<DadosCnpjBrasilApi | null> {
  const raw = (await fetchJsonComTimeout(url)) as {
    razao_social?: string;
    nome_fantasia?: string;
    uf?: string;
    municipio?: string;
    codigo_municipio_ibge?: number;
    cnae_fiscal?: number;
    cnae_fiscal_descricao?: string;
    cnaes_secundarios?: Array<{ descricao?: string }>;
  } | null;

  if (!raw?.razao_social) return null;

  return montarResultado({
    cnpj,
    razaoSocial: raw.razao_social,
    nomeFantasia: raw.nome_fantasia,
    uf: raw.uf,
    municipio: raw.municipio,
    codigoMunicipioIbge: raw.codigo_municipio_ibge,
    cnaePrincipalCodigo: raw.cnae_fiscal,
    cnaePrincipalDescricao: raw.cnae_fiscal_descricao,
    cnaesSecundariosDescricoes: (raw.cnaes_secundarios ?? []).map((c) => c.descricao ?? ''),
  });
}

/** Provedor 3: CNPJ.ws Pública (muito rápida para CNPJs recentes) */
async function consultarCnpjWs(cnpj: string): Promise<DadosCnpjBrasilApi | null> {
  const raw = (await fetchJsonComTimeout(`https://publica.cnpj.ws/cnpj/${cnpj}`)) as {
    razao_social?: string;
    estabelecimento?: {
      nome_fantasia?: string;
      estado?: { sigla?: string };
      cidade?: { nome?: string; ibge_id?: number };
      atividade_principal?: { id?: string; descricao?: string };
      atividades_secundarias?: Array<{ descricao?: string }>;
    };
  } | null;

  if (!raw?.razao_social) return null;
  const est = raw.estabelecimento;

  return montarResultado({
    cnpj,
    razaoSocial: raw.razao_social,
    nomeFantasia: est?.nome_fantasia,
    uf: est?.estado?.sigla,
    municipio: est?.cidade?.nome,
    codigoMunicipioIbge: est?.cidade?.ibge_id,
    cnaePrincipalCodigo: est?.atividade_principal?.id,
    cnaePrincipalDescricao: est?.atividade_principal?.descricao,
    cnaesSecundariosDescricoes: (est?.atividades_secundarias ?? []).map((c) => c.descricao ?? ''),
  });
}

/** Provedor 4: ReceitaWS Pública */
async function consultarReceitaWs(cnpj: string): Promise<DadosCnpjBrasilApi | null> {
  const raw = (await fetchJsonComTimeout(`https://receitaws.com.br/v1/cnpj/${cnpj}`)) as {
    status?: string;
    nome?: string;
    fantasia?: string;
    uf?: string;
    municipio?: string;
    atividade_principal?: Array<{ code?: string; text?: string }>;
    atividades_secundarias?: Array<{ code?: string; text?: string }>;
  } | null;

  if (!raw || raw.status === 'ERROR' || !raw.nome) return null;
  const principal = raw.atividade_principal?.[0];

  return montarResultado({
    cnpj,
    razaoSocial: raw.nome,
    nomeFantasia: raw.fantasia,
    uf: raw.uf,
    municipio: raw.municipio,
    cnaePrincipalCodigo: principal?.code,
    cnaePrincipalDescricao: principal?.text,
    cnaesSecundariosDescricoes: (raw.atividades_secundarias ?? []).map((c) => c.text ?? ''),
  });
}

/**
 * Consulta o CNPJ em cascata (BrasilAPI -> Minha Receita -> CNPJ.ws -> ReceitaWS)
 * para garantir alta disponibilidade mesmo com CNPJs novos ou bloqueios de IP.
 */
export async function consultarCnpjBrasilApi(cnpjRaw: string): Promise<DadosCnpjBrasilApi | null> {
  const cnpj = limparCnpj(cnpjRaw);
  if (!validarCnpj(cnpj)) return null;

  return (
    (await consultarFormatoBrasilApi(`https://brasilapi.com.br/api/cnpj/v1/${cnpj}`, cnpj)) ??
    (await consultarFormatoBrasilApi(`https://minhareceita.org/${cnpj}`, cnpj)) ??
    (await consultarCnpjWs(cnpj)) ??
    (await consultarReceitaWs(cnpj))
  );
}