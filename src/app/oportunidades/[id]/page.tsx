import { notFound, redirect } from 'next/navigation';
import { z } from 'zod';
import { DashboardShell } from '@/components/domain/dashboard-shell';
import {
  DetalheOportunidadeScreen,
  type OpportunityDetailData,
} from '@/components/stitch/detalhe-oportunidade-screen';
import type { SelectOption } from '@/components/stitch/types';
import { requireAuthContext } from '@/lib/supabase/auth';
import { createClient } from '@/lib/supabase/server';
import {
  formatarCnpj,
  formatarDataHoraBR,
  formatarMoedaBRL,
  formatarNumeroProcesso,
} from '@/lib/format';
import {
  atualizarStatusFunilAction,
  enviarResumoWhatsAppAction,
  salvarNotasInternasAction,
} from '@/actions/matches';
import type { ResumoIA } from '@/lib/schemas/oportunidade';

export const dynamic = 'force-dynamic';

interface DetalhePageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

interface MatchDetailRow {
  id: string;
  score_aderencia: number | null;
  confianca_extracao: 'alta' | 'media' | 'baixa' | null;
  status_funil: string;
  notas_internas: string | null;
  resumo_ia_json: ResumoIA | null;
  oportunidades:
    | {
        fonte: string;
        cnpj_orgao: string;
        nome_orgao: string;
        municipio_nome: string | null;
        uf: string;
        modalidade: string;
        numero_processo: string;
        ano: number;
        objeto_bruto: string;
        valor_estimado: number | null;
        valor_sigiloso: boolean;
        data_publicacao: string | null;
        data_encerramento: string | null;
        url_oficial: string;
      }
    | Array<{
        fonte: string;
        cnpj_orgao: string;
        nome_orgao: string;
        municipio_nome: string | null;
        uf: string;
        modalidade: string;
        numero_processo: string;
        ano: number;
        objeto_bruto: string;
        valor_estimado: number | null;
        valor_sigiloso: boolean;
        data_publicacao: string | null;
        data_encerramento: string | null;
        url_oficial: string;
      }>
    | null;
}

const STATUS_OPTIONS: SelectOption[] = [
  { value: 'novo', label: 'Novo' },
  { value: 'em_analise', label: 'Em Análise' },
  { value: 'participando', label: 'Participando' },
  { value: 'descartado', label: 'Descartado' },
];

function rotuloConfianca(nivel: string | null | undefined): string {
  if (nivel === 'alta') return 'Alta';
  if (nivel === 'media') return 'Média';
  if (nivel === 'baixa') return 'Baixa';
  return 'Não avaliada';
}

export default async function DetalheOportunidadePage({ params, searchParams }: DetalhePageProps) {
  const auth = await requireAuthContext();

  if (auth.acessoBloqueado) {
    redirect('/assinatura');
  }

  const { id } = await params;

  if (!z.string().uuid().safeParse(id).success) {
    notFound();
  }

  const qs = await searchParams;
  const notaMsg = typeof qs.nota_msg === 'string' ? qs.nota_msg : null;
  const waMsg = typeof qs.wa_msg === 'string' ? qs.wa_msg : null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('matches_oportunidades')
    .select(
      'id, score_aderencia, confianca_extracao, status_funil, notas_internas, resumo_ia_json, oportunidades(fonte, cnpj_orgao, nome_orgao, municipio_nome, uf, modalidade, numero_processo, ano, objeto_bruto, valor_estimado, valor_sigiloso, data_publicacao, data_encerramento, url_oficial)'
    )
    .eq('id', id)
    .eq('tenant_id', auth.tenantId)
    .single();

  if (error || !data) {
    notFound();
  }

  const row = data as unknown as MatchDetailRow;
  const op = Array.isArray(row.oportunidades) ? row.oportunidades[0] : row.oportunidades;
  if (!op) {
    notFound();
  }

  const resumo = row.resumo_ia_json;
  const cidadeUf = op.municipio_nome ? `${op.municipio_nome}/${op.uf}` : op.uf;
  const procFormatado = formatarNumeroProcesso(op.numero_processo, op.ano);

  const opportunity: OpportunityDetailData = {
    id: row.id,
    breadcrumbLabel: `Processo ${procFormatado} — ${cidadeUf}`,
    modalidade: op.modalidade,
    isOfficialPncp: op.fonte === 'pncp',
    orgaoTitle: `${op.nome_orgao} — ${cidadeUf}`,
    cnpjLabel: formatarCnpj(op.cnpj_orgao),
    processoLabel: procFormatado,
    ai: resumo
      ? {
          scorePercent: row.score_aderencia ?? resumo.score_aderencia,
          confidenceLabel: rotuloConfianca(row.confianca_extracao ?? resumo.confianca_extracao),
          executiveSummary: resumo.resumo_executivo,
          scoreJustification: resumo.justificativa_score,
          criticalRequirements: (resumo.exigencias_criticas ?? []).map((label) => ({ label })),
        }
      : null,
    originalObject: op.objeto_bruto,
    estimatedValueLabel: formatarMoedaBRL(op.valor_estimado, op.valor_sigiloso),
    publishedAtLabel: op.data_publicacao ? formatarDataHoraBR(op.data_publicacao) : null,
    deadlineLabel: op.data_encerramento ? formatarDataHoraBR(op.data_encerramento) : null,
    officialUrl: op.url_oficial,
    status: row.status_funil,
  };

  return (
    <DashboardShell auth={auth} activeKey="oportunidades">
      <DetalheOportunidadeScreen
        opportunity={opportunity}
        listHref="/dashboard"
        backHref="/dashboard"
        statusOptions={STATUS_OPTIONS}
        updateStatusAction={atualizarStatusFunilAction}
        sendWhatsAppAction={enviarResumoWhatsAppAction}
        saveNotesAction={salvarNotasInternasAction}
        notesDefaultValue={row.notas_internas ?? ''}
        notesStatusMessage={notaMsg}
        whatsAppStatusMessage={waMsg}
      />
    </DashboardShell>
  );
}