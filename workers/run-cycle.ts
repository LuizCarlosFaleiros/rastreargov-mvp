import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const envArgs = existsSync('.env.local') ? ['--env-file=.env.local'] : [];

const etapas = [
  { nome: 'Coletor PNCP', script: 'workers/collectors/pncp.ts' },
  { nome: 'Matching e Resumo IA', script: 'workers/pipeline/run-matching.ts' },
  { nome: 'Alertas WhatsApp', script: 'workers/pipeline/send-alerts.ts' },
];

console.log('====================================================');
console.log('[RastrearGov] Iniciando ciclo completo de monitoramento');
console.log('====================================================');

let houveFalha = false;

for (const etapa of etapas) {
  console.log(`\n▶ Etapa: ${etapa.nome}`);
  const resultado = spawnSync(
    process.execPath,
    ['--import', 'tsx', ...envArgs, etapa.script],
    { stdio: 'inherit' }
  );

  if (resultado.status !== 0) {
    console.error(`✖ Etapa "${etapa.nome}" encerrou com código ${resultado.status ?? 'desconhecido'}.`);
    houveFalha = true;
  }
}

console.log('\n====================================================');
console.log(houveFalha ? '[RastrearGov] Ciclo finalizado com alertas.' : '[RastrearGov] Ciclo concluído com sucesso.');
console.log('====================================================');

if (houveFalha) process.exit(1);