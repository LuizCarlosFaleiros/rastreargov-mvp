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

export async function consultarCnpjBrasilApi(cnpjRaw: string): Promise<DadosCnpjBrasilApi | null> {
  const cnpj = limparCnpj(cnpjRaw);
  if (!validarCnpj(cnpj)) return null;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);

    const res = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${cnpj}`, {
      signal: controller.signal,
      cache: 'no-store',
    });
    clearTimeout(timeout);

    if (!res.ok) return null;

    const data = (await res.json()) as {
      cnpj?: string;
      razao_social?: string;
      nome_fantasia?: string;
      uf?: string;
      municipio?: string;
      codigo_municipio_ibge?: number;
      cnae_fiscal?: number;
      cnae_fiscal_descricao?: string;
      cnaes_secundarios?: Array<{ codigo?: number; descricao?: string }>;
    };

    const principalDesc = String(data.cnae_fiscal_descricao ?? '').trim();
    const secundariasDesc = (data.cnaes_secundarios ?? [])
      .map((c) => String(c.descricao ?? '').trim())
      .filter(Boolean)
      .slice(0, 4);

    const palavrasSugeridas = extrairPalavrasChaveCnae(
      [principalDesc, ...secundariasDesc].filter(Boolean)
    );

    return {
      cnpj,
      razaoSocial: String(data.razao_social ?? '').trim(),
      nomeFantasia: String(data.nome_fantasia ?? '').trim() || null,
      uf: String(data.uf ?? 'SP').trim().toUpperCase().slice(0, 2) || 'SP',
      municipio: String(data.municipio ?? '').trim(),
      codigoMunicipioIbge: data.codigo_municipio_ibge
        ? String(data.codigo_municipio_ibge).padStart(7, '0')
        : null,
      cnaePrincipalCodigo: data.cnae_fiscal ? String(data.cnae_fiscal) : '',
      cnaePrincipalDescricao: principalDesc,
      cnaesSecundariosDescricoes: secundariasDesc,
      palavrasSugeridas,
    };
  } catch {
    return null;
  }
}