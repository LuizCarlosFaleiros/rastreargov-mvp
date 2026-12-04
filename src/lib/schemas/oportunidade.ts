import { z } from 'zod';

function normalizarPrazoIso(val: unknown): string | null {
  if (val === null || val === undefined) return null;
  if (typeof val !== 'string') return null;

  const limpo = val.trim();
  if (!limpo || /^(null|n\/a|nao informado|não informado)$/i.test(limpo)) {
    return null;
  }

  // Aceita "YYYY-MM-DD HH:mm" ou "YYYY-MM-DDTHH:mm..." -> normaliza para "YYYY-MM-DDTHH:mm"
  const comHora = limpo.match(/^(\d{4}-\d{2}-\d{2})[T\s](\d{2}:\d{2})/);
  if (comHora) return `${comHora[1]}T${comHora[2]}`;

  // Aceita apenas data "YYYY-MM-DD"
  const apenasData = limpo.match(/^(\d{4}-\d{2}-\d{2})$/);
  if (apenasData) return apenasData[1];

  // Qualquer outro texto livre da IA degrada com segurança para null
  return null;
}

// Contrato exato do retorno da IA (espelha o JSON Schema do AI Studio)
export const ResumoIASchema = z.object({
  resumo_executivo: z
    .string()
    .trim()
    .min(5)
    .transform((s) => s.slice(0, 260)),
  valor_estimado_brl: z.number().nonnegative().nullable(),
  prazo_limite_iso: z.preprocess(
    normalizarPrazoIso,
    z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/)
      .nullable()
  ),
  exigencias_criticas: z
    .array(z.string().trim().transform((s) => s.slice(0, 140)))
    .max(10),
  score_aderencia: z.number().int().min(0).max(100),
  justificativa_score: z
    .string()
    .trim()
    .min(5)
    .transform((s) => s.slice(0, 300)),
  confianca_extracao: z.enum(['alta', 'media', 'baixa']),
});

export type ResumoIA = z.infer<typeof ResumoIASchema>;

// Schema tolerante para validar os dados brutos vindos da API do PNCP
export const PncpContratacaoSchema = z.object({
  numeroControlePNCP: z.string().min(1),
  anoCompra: z.number().int(),
  sequencialCompra: z.number().int(),
  numeroCompra: z.string().optional().nullable(),
  processo: z.string().optional().nullable(),
  objetoCompra: z.string().min(1),
  modalidadeNome: z.string().min(1),
  valorTotalEstimado: z.number().nullable().optional(),
  dataPublicacaoPncp: z.string().nullable().optional(),
  dataAberturaProposta: z.string().nullable().optional(),
  dataEncerramentoProposta: z.string().nullable().optional(),
  linkSistemaOrigem: z.string().nullable().optional(),
  orgaoEntidade: z.object({
    cnpj: z.string().min(14),
    razaoSocial: z.string().min(1),
  }),
  unidadeOrgao: z.object({
    ufSigla: z.string().length(2),
    municipioNome: z.string().nullable().optional(),
    codigoIbge: z.union([z.string(), z.number()]).nullable().optional(),
  }),
});

export type PncpContratacao = z.infer<typeof PncpContratacaoSchema>;

// Objeto interno normalizado (usado por PNCP, Fiorilli e Betha)
export const OportunidadeNormalizadaSchema = z.object({
  hash_processo: z.string().length(64),
  fonte: z.enum(['pncp', 'fiorilli', 'betha', 'manual']),
  id_externo: z.string().nullable(),
  cnpj_orgao: z.string().length(14),
  nome_orgao: z.string().min(1),
  municipio_nome: z.string().nullable(),
  municipio_ibge: z.string().max(7).nullable(),
  uf: z.string().length(2),
  modalidade: z.string().min(1),
  numero_processo: z.string().min(1),
  ano: z.number().int(),
  objeto_bruto: z.string().min(1),
  valor_estimado: z.number().nullable(),
  valor_sigiloso: z.boolean(),
  data_publicacao: z.string().nullable(),
  data_abertura: z.string().nullable(),
  data_encerramento: z.string().nullable(),
  url_oficial: z.string().url(),
  anexo_principal_url: z.string().url().nullable(),
  payload_bruto: z.unknown(),
});

export type OportunidadeNormalizada = z.infer<typeof OportunidadeNormalizadaSchema>;