import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

import { createHash } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import {
  PncpContratacaoSchema,
  OportunidadeNormalizadaSchema,
  type OportunidadeNormalizada,
} from '../../src/lib/schemas/oportunidade';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error('Variáveis NEXT_PUBLIC_SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY ausentes no .env.local.');
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

const PNCP_BASE_URL = 'https://pncp.gov.br/api/consulta/v1/contratacoes/publicacao';

// Modalidades prioritárias na Lei 14.133/2021 (PNCP)
const MODALIDADES_PRIORITARIAS = [
  { codigo: 8, nome: 'Dispensa de Licitação' },
  { codigo: 6, nome: 'Pregão - Eletrônico' },
  { codigo: 9, nome: 'Inexigibilidade' },
  { codigo: 4, nome: 'Concorrência - Eletrônica' },
];

function formatarDataPncp(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

function limparCnpj(cnpj: string): string {
  return cnpj.replace(/\D/g, '').padStart(14, '0').slice(0, 14);
}

function gerarHashProcesso(
  cnpjOrgao: string,
  numeroProcesso: string,
  ano: number,
  modalidade: string
): string {
  const base = [
    limparCnpj(cnpjOrgao),
    numeroProcesso.trim().toUpperCase(),
    String(ano),
    modalidade.trim().toUpperCase(),
  ].join('|');

  return createHash('sha256').update(base).digest('hex');
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchComRetry(url: string, tentativas = 3): Promise<Response> {
  for (let i = 1; i <= tentativas; i++) {
    try {
      const res = await fetch(url, {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'RastrearGov-Collector/1.0',
        },
        signal: AbortSignal.timeout(45000), // API de consulta do PNCP costuma levar 15-35s
      });

      if (res.ok || res.status === 204) return res;

      // Retry apenas em rate-limit (429) ou erro temporário do servidor (5xx)
      if (res.status === 429 || res.status >= 500) {
        const espera = Math.pow(2, i) * 1000;
        console.warn(`[PNCP] HTTP ${res.status}. Tentativa ${i}/${tentativas}. Aguardando ${espera}ms...`);
        await sleep(espera);
        continue;
      }

      throw new Error(`Erro HTTP não recuperável: ${res.status}`);
    } catch (err) {
      if (i === tentativas) throw err;
      const espera = Math.pow(2, i) * 1000;
      console.warn(`[PNCP] Falha de rede (${(err as Error).message}). Tentativa ${i}/${tentativas}...`);
      await sleep(espera);
    }
  }
  throw new Error('Limite de tentativas excedido no PNCP.');
}

function montarUrlOficialPncp(cnpj: string, ano: number, sequencial: number): string {
  return `https://pncp.gov.br/app/editais/${limparCnpj(cnpj)}/${ano}/${sequencial}`;
}

async function coletarModalidade(params: {
  dataInicial: string;
  dataFinal: string;
  codigoModalidade: number;
  uf?: string; // undefined = busca nacional (todo o Brasil)
  maxPaginas?: number;
}): Promise<number> {
  const { dataInicial, dataFinal, codigoModalidade, uf, maxPaginas = 3 } = params;
  let totalSalvos = 0;

  for (let pagina = 1; pagina <= maxPaginas; pagina++) {
    const query = new URLSearchParams({
      dataInicial,
      dataFinal,
      codigoModalidadeContratacao: String(codigoModalidade),
      pagina: String(pagina),
      tamanhoPagina: '20', // Lote mais leve para resposta mais rápida no PNCP
    });

    if (uf) query.set('uf', uf.toUpperCase());

    const url = `${PNCP_BASE_URL}?${query.toString()}`;
    const res = await fetchComRetry(url);

    if (res.status === 204) break; // Sem mais resultados

    const json = (await res.json()) as { data?: unknown[]; totalPaginas?: number };
    const itensBrutos = Array.isArray(json.data) ? json.data : [];

    if (itensBrutos.length === 0) break;

    const loteValido: OportunidadeNormalizada[] = [];

    for (const raw of itensBrutos) {
      const parsed = PncpContratacaoSchema.safeParse(raw);
      if (!parsed.success) continue; // Descarta registros malformados sem derrubar o lote

      const item = parsed.data;
      const cnpjLimpo = limparCnpj(item.orgaoEntidade.cnpj);
      const numeroProcesso = item.processo || item.numeroCompra || String(item.sequencialCompra);
      const urlOficial = montarUrlOficialPncp(cnpjLimpo, item.anoCompra, item.sequencialCompra);

      const normalizado = OportunidadeNormalizadaSchema.safeParse({
        hash_processo: gerarHashProcesso(cnpjLimpo, numeroProcesso, item.anoCompra, item.modalidadeNome),
        fonte: 'pncp',
        id_externo: item.numeroControlePNCP,
        cnpj_orgao: cnpjLimpo,
        nome_orgao: item.orgaoEntidade.razaoSocial.trim(),
        municipio_nome: item.unidadeOrgao.municipioNome ?? null,
        municipio_ibge: item.unidadeOrgao.codigoIbge ? String(item.unidadeOrgao.codigoIbge).slice(0, 7) : null,
        uf: item.unidadeOrgao.ufSigla.toUpperCase(),
        modalidade: item.modalidadeNome.trim(),
        numero_processo: numeroProcesso,
        ano: item.anoCompra,
        objeto_bruto: item.objetoCompra.trim(),
        valor_estimado: item.valorTotalEstimado ?? null,
        valor_sigiloso: item.valorTotalEstimado === null || item.valorTotalEstimado === undefined,
        data_publicacao: item.dataPublicacaoPncp ?? null,
        data_abertura: item.dataAberturaProposta ?? null,
        data_encerramento: item.dataEncerramentoProposta ?? null,
        url_oficial: urlOficial,
        anexo_principal_url: null,
        payload_bruto: raw,
      });

      if (normalizado.success) {
        loteValido.push(normalizado.data);
      }
    }

    if (loteValido.length > 0) {
      const { error } = await supabase
        .from('oportunidades')
        .upsert(loteValido, { onConflict: 'hash_processo', ignoreDuplicates: false });

      if (error) {
        console.error('[PNCP] Erro ao gravar lote no Supabase:', error.message);
      } else {
        totalSalvos += loteValido.length;
      }
    }

    const totalPaginas = json.totalPaginas ?? pagina;
    if (pagina >= totalPaginas) break;

    await sleep(600); // Respeita a API pública entre páginas
  }

  return totalSalvos;
}

async function main() {
  const hoje = new Date();
  const inicio = new Date();
  inicio.setDate(hoje.getDate() - 1); // Janela de 1 dia para coleta rápida e focada

  const dataInicial = formatarDataPncp(inicio);
  const dataFinal = formatarDataPncp(hoje);
  const ufAlvo = process.env.PNCP_UF || 'SP'; // Defina PNCP_UF="" para coletar o Brasil inteiro

  console.log(`[PNCP] Iniciando coleta (${dataInicial} a ${dataFinal}) | UF: ${ufAlvo || 'NACIONAL'}`);

  let grandTotal = 0;
  for (const mod of MODALIDADES_PRIORITARIAS) {
    try {
      const qtd = await coletarModalidade({
        dataInicial,
        dataFinal,
        codigoModalidade: mod.codigo,
        uf: ufAlvo || undefined,
        maxPaginas: 3, // Até 60 registros por modalidade no teste inicial
      });
      console.log(`  ✔ ${mod.nome}: ${qtd} oportunidades processadas.`);
      grandTotal += qtd;
    } catch (err) {
      console.error(`  ✖ Falha na modalidade ${mod.nome}:`, (err as Error).message);
    }
    await sleep(800);
  }

  console.log(`[PNCP] Coleta finalizada. Total processado: ${grandTotal}`);
}

main().catch((err) => {
  console.error('[PNCP] Erro fatal:', err);
  process.exit(1);
});