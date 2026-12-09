import { writeFileSync } from 'node:fs';

const UF = 'SP';
const DIAS = 30;
const TAMANHO_PAGINA = 50;
// Principais modalidades (6 = Pregão Eletrônico, 8 = Dispensa, 4 = Concorrência Eletrônica, 9 = Inexigibilidade)
const MODALIDADES = [
  { codigo: 6, nome: 'Pregão Eletrônico' },
  { codigo: 8, nome: 'Dispensa de Licitação' },
  { codigo: 4, nome: 'Concorrência Eletrônica' },
  { codigo: 9, nome: 'Inexigibilidade' },
];

interface ItemPNCP {
  unidadeOrgao?: {
    municipioNome?: string;
    codigoIbge?: string;
    ufSigla?: string;
  };
  dataPublicacaoPncp?: string;
}

interface RespostaPNCP {
  data?: ItemPNCP[];
  totalPaginas?: number;
  totalRegistros?: number;
}

function formatarDataPNCP(data: Date): string {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${ano}${mes}${dia}`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchComRetry(url: URL, tentativas = 5): Promise<Response> {
  for (let i = 1; i <= tentativas; i++) {
    try {
      const res = await fetch(url, {
        headers: { Connection: 'close' },
        signal: AbortSignal.timeout(25000),
      });

      if ((res.status === 429 || res.status >= 500) && i < tentativas) {
        const espera = 2000 * i;
        console.warn(`  ↻ HTTP ${res.status} na tentativa ${i}/${tentativas}. Aguardando ${espera}ms...`);
        await sleep(espera);
        continue;
      }

      return res;
    } catch (err) {
      if (i === tentativas) throw err;
      const espera = 2000 * i;
      console.warn(`  ↻ Conexão caiu na tentativa ${i}/${tentativas}. Aguardando ${espera}ms...`);
      await sleep(espera);
    }
  }

  throw new Error('Falha inesperada no fetchComRetry');
}

async function main() {
  const hoje = new Date();
  const inicio = new Date();
  inicio.setDate(hoje.getDate() - DIAS);

  const dataInicial = formatarDataPNCP(inicio);
  const dataFinal = formatarDataPNCP(hoje);

  console.log(`[PNCP] Levantando municípios de ${UF} entre ${dataInicial} e ${dataFinal}...`);

  const municipios = new Map<
    string,
    { nome: string; ibge: string; total: number; ultimaPublicacao: string }
  >();
  let totalPublicacoes = 0;

  for (const mod of MODALIDADES) {
    let pagina = 1;
    let totalPaginas = 1;

    console.log(`\n▶ Consultando ${mod.nome} (código ${mod.codigo})...`);

    while (pagina <= totalPaginas) {
      const url = new URL('https://pncp.gov.br/api/consulta/v1/contratacoes/publicacao');
      url.searchParams.set('dataInicial', dataInicial);
      url.searchParams.set('dataFinal', dataFinal);
      url.searchParams.set('codigoModalidadeContratacao', String(mod.codigo));
      url.searchParams.set('uf', UF);
      url.searchParams.set('pagina', String(pagina));
      url.searchParams.set('tamanhoPagina', String(TAMANHO_PAGINA));

      const res = await fetchComRetry(url);

      if (res.status === 204) {
        break;
      }

      if (!res.ok) {
        console.error(`  ✖ Erro HTTP ${res.status} na página ${pagina}. Pulando modalidade.`);
        break;
      }

      const json = (await res.json()) as RespostaPNCP;
      totalPaginas = json.totalPaginas ?? 1;

      if (pagina === 1) {
        console.log(`  → ${json.totalRegistros ?? 0} registros em ${totalPaginas} página(s).`);
      }

      for (const item of json.data ?? []) {
        const nome = item.unidadeOrgao?.municipioNome?.trim();
        if (!nome) continue;

        totalPublicacoes++;
        const ibge = item.unidadeOrgao?.codigoIbge ?? '';
        const chave = ibge || nome.toLowerCase();
        const dataPub = (item.dataPublicacaoPncp ?? '').slice(0, 10);

        const atual = municipios.get(chave);
        if (atual) {
          atual.total += 1;
          if (dataPub > atual.ultimaPublicacao) atual.ultimaPublicacao = dataPub;
        } else {
          municipios.set(chave, {
            nome,
            ibge,
            total: 1,
            ultimaPublicacao: dataPub,
          });
        }
      }

      if (pagina % 10 === 0 || pagina === totalPaginas) {
        console.log(`  ✔ Página ${pagina}/${totalPaginas} | Municípios únicos até agora: ${municipios.size}`);
      }

      pagina++;
      await sleep(500);
    }
  }

  const listaOrdenada = Array.from(municipios.values()).sort((a, b) => b.total - a.total);
  const percentual = ((listaOrdenada.length / 645) * 100).toFixed(1);

  console.log('\n====================================================');
  console.log(`Municípios de ${UF} ativos no PNCP (últimos ${DIAS} dias): ${listaOrdenada.length} de 645 (${percentual}%)`);
  console.log(`Total de publicações mapeadas no período: ${totalPublicacoes}`);
  console.log('====================================================');
  console.log('\nTop 30 municípios por volume de publicações:');
  for (const m of listaOrdenada.slice(0, 30)) {
    console.log(`  - ${m.nome} (${m.ibge}): ${m.total} publicações | última em ${m.ultimaPublicacao}`);
  }

  const linhasCsv = [
    'municipio,codigo_ibge,total_publicacoes,ultima_publicacao',
    ...listaOrdenada.map((m) => `"${m.nome}",${m.ibge},${m.total},${m.ultimaPublicacao}`),
  ];

  const arquivoSaida = 'municipios-pncp-sp.csv';
  writeFileSync(arquivoSaida, '\uFEFF' + linhasCsv.join('\n'), 'utf8');
  console.log(`\n✔ Lista completa salva em: ${arquivoSaida}`);
}

main().catch((err) => {
  console.error('[PNCP] Erro fatal:', err);
  process.exit(1);
});