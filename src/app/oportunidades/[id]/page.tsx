import { revalidatePath } from 'next/cache';
import { notFound, redirect } from 'next/navigation';
import { createClient as createAdminClient } from '@supabase/supabase-js';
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
import { resumirOportunidadeComIA } from '../../../../workers/pipeline/ai-summarizer';

export const dynamic = 'force-dynamic';

interface DetalhePageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

interface MatchDetailRow {
  id: string;
  perfil_id: string | null;
  score_aderencia: number | null;
  confianca_extracao: 'alta' | 'media' | 'baixa' | null;
  status_funil: string;
  notas_internas: string | null;
  resumo_ia_json: ResumoIA | null;
  oportunidades:
    | {
        id: string;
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
        id: string;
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

function isResumoPreenchido(resumo: ResumoIA | null | undefined): resumo is ResumoIA {
  return Boolean(
    resumo &&
      typeof resumo === 'object' &&
      typeof resumo.resumo_executivo === 'string' &&
      resumo.resumo_executivo.trim().length > 0
  );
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
      'id, perfil_id, score_aderencia, confianca_extracao, status_funil, notas_internas, resumo_ia_json, oportunidades(id, fonte, cnpj_orgao, nome_orgao, municipio_nome, uf, modalidade, numero_processo, ano, objeto_bruto, valor_estimado, valor_sigiloso, data_publicacao, data_encerramento, url_oficial)'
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

  let resumo: ResumoIA | null = isResumoPreenchido(row.resumo_ia_json) ? row.resumo_ia_json : null;
  let scoreAtual = row.score_aderencia;
  let confiancaAtual = row.confianca_extracao;
  let erroIaDetalhe: string | null = null;

  const geminiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();

  // IA sob demanda: se o match ainda não possui análise válida, gera agora
  if (!resumo && geminiKey) {
    try {
      const perfilQuery = supabase
        .from('perfis_monitoramento')
        .select('palavras_positivas, palavras_negativas')
        .eq('tenant_id', auth.tenantId);

      const { data: perfilData } = row.perfil_id
        ? await perfilQuery.eq('id', row.perfil_id).maybeSingle()
        : await perfilQuery.limit(1).maybeSingle();

      const gerada = await resumirOportunidadeComIA(
        {
          id: op.id,
          nome_orgao: op.nome_orgao,
          municipio_nome: op.municipio_nome,
          uf: op.uf,
          modalidade: op.modalidade,
          numero_processo: op.numero_processo,
          ano: op.ano,
          objeto_bruto: op.objeto_bruto,
          valor_estimado: op.valor_estimado,
          valor_sigiloso: op.valor_sigiloso,
          data_encerramento: op.data_encerramento,
          url_oficial: op.url_oficial,
        },
        {
          palavras_positivas: (perfilData?.palavras_positivas as string[] | null) ?? ['licitacao'],
          palavras_negativas: (perfilData?.palavras_negativas as string[] | null) ?? [],
        }
      );

      if (gerada) {
        resumo = gerada;
        scoreAtual = gerada.score_aderencia;
        confiancaAtual = gerada.confianca_extracao;

        const updatePayload = {
          resumo_ia_json: gerada,
          score_aderencia: gerada.score_aderencia,
          confianca_extracao: gerada.confianca_extracao,
        };

        if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
          const admin = createAdminClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL,
            process.env.SUPABASE_SERVICE_ROLE_KEY,
            { auth: { persistSession: false, autoRefreshToken: false } }
          );

          await admin
            .from('matches_oportunidades')
            .update(updatePayload)
            .eq('id', row.id)
            .eq('tenant_id', auth.tenantId);
        } else {
          await supabase
            .from('matches_oportunidades')
            .update(updatePayload)
            .eq('id', row.id)
            .eq('tenant_id', auth.tenantId);
        }
      } else {
        erroIaDetalhe = 'A IA não retornou um resumo estruturado nesta tentativa.';
      }
    } catch (err) {
      erroIaDetalhe = (err as Error).message || 'Falha temporária na API do Gemini.';
      console.error('[Detalhe IA Sob Demanda] Falha ao resumir:', erroIaDetalhe);
    }
  } else if (!resumo && !geminiKey) {
    erroIaDetalhe = 'Chave GEMINI_API_KEY não configurada nas variáveis de ambiente da Vercel.';
  }

  async function reprocessarIaAction() {
    'use server';
    revalidatePath(`/oportunidades/${id}`);
  }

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
          scorePercent: scoreAtual ?? resumo.score_aderencia,
          confidenceLabel: rotuloConfianca(confiancaAtual ?? resumo.confianca_extracao),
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
      {!resumo ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
          <div>
            <p className="font-semibold">Análise automática pendente para este edital</p>
            <p className="mt-0.5 text-amber-800">
              {erroIaDetalhe ?? 'Clique ao lado para solicitar a leitura imediata pela IA.'}
            </p>
          </div>
          <form action={reprocessarIaAction}>
            <button
              type="submit"
              className="rounded-lg bg-amber-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-800"
            >
              Gerar Análise com IA Agora
            </button>
          </form>
        </div>
      ) : null}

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