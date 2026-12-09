import { NextRequest, NextResponse } from 'next/server';
import { createClient as createAdminClient } from '@supabase/supabase-js';
import { consultarCnpjBrasilApi, limparCnpj, validarCnpj } from '@/lib/cnpj';

function normalizarWhatsAppLead(raw: unknown): string | null {
  const digitos = String(raw ?? '').replace(/\D/g, '');
  if (!digitos) return null;

  let local = digitos;
  if (local.startsWith('55') && (local.length === 12 || local.length === 13)) {
    local = local.slice(2);
  }

  if (local.length !== 10 && local.length !== 11) return null;
  if (/^(\d)\1+$/.test(local)) return null;
  if (Number(local.slice(0, 2)) < 11) return null;

  return `55${local}`;
}

interface OportunidadePreviewRow {
  id: string;
  nome_orgao: string;
  municipio_nome: string | null;
  uf: string;
  modalidade: string;
  numero_processo: string;
  ano: number;
  objeto_bruto: string;
  valor_estimado: number | null;
  valor_sigiloso: boolean;
  data_encerramento: string | null;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const cnpj = limparCnpj(String(body.cnpj ?? ''));
    const whatsapp = normalizarWhatsAppLead(body.whatsapp);

    if (!validarCnpj(cnpj)) {
      return NextResponse.json(
        { error: 'Informe um CNPJ válido com 14 dígitos.' },
        { status: 400 }
      );
    }

    if (!whatsapp) {
      return NextResponse.json(
        { error: 'Informe um número de WhatsApp válido com DDD.' },
        { status: 400 }
      );
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !serviceKey) {
      return NextResponse.json(
        { error: 'Serviço temporariamente indisponível.' },
        { status: 500 }
      );
    }

    const dadosReceita = await consultarCnpjBrasilApi(cnpj);
    if (!dadosReceita || !dadosReceita.razaoSocial) {
      return NextResponse.json(
        { error: 'Não encontramos esse CNPJ na base da Receita. Confira os números e tente novamente.' },
        { status: 404 }
      );
    }

    const admin = createAdminClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const palavras = dadosReceita.palavrasSugeridas.slice(0, 6);
    const agoraIso = new Date().toISOString();

    const buscarOportunidades = async (filtrarUf: boolean) => {
      let query = admin
        .from('oportunidades')
        .select(
          'id, nome_orgao, municipio_nome, uf, modalidade, numero_processo, ano, objeto_bruto, valor_estimado, valor_sigiloso, data_encerramento',
          { count: 'exact' }
        )
        .or(`data_encerramento.is.null,data_encerramento.gte.${agoraIso}`)
        .order('coletado_em', { ascending: false })
        .limit(3);

      if (filtrarUf && dadosReceita.uf) {
        query = query.eq('uf', dadosReceita.uf);
      }

      if (palavras.length > 0) {
        const filtroPalavras = palavras
          .map((p) => `objeto_bruto.ilike.%${p}%`)
          .join(',');
        query = query.or(filtroPalavras);
      }

      return query;
    };

    // 1. Tenta primeiro no estado da empresa; se não houver, busca em todo o Brasil
    let abrangencia: 'estado' | 'brasil' = 'estado';
    let busca = await buscarOportunidades(true);

    if ((busca.count ?? 0) === 0) {
      abrangencia = 'brasil';
      busca = await buscarOportunidades(false);
    }

    const totalEncontrado = busca.count ?? 0;
    const itens = ((busca.data ?? []) as OportunidadePreviewRow[]).map((op) => ({
      id: op.id,
      orgao: op.nome_orgao,
      local: op.municipio_nome ? `${op.municipio_nome} - ${op.uf}` : op.uf,
      modalidade: op.modalidade,
      objeto:
        op.objeto_bruto.length > 180
          ? `${op.objeto_bruto.slice(0, 177)}...`
          : op.objeto_bruto,
      valorEstimado: op.valor_sigiloso ? null : op.valor_estimado,
      valorSigiloso: op.valor_sigiloso,
      dataEncerramento: op.data_encerramento,
    }));

    // 2. Registra/atualiza o lead na tabela leads_consulta para acompanhamento no /admin
    const { data: leadExistente } = await admin
      .from('leads_consulta')
      .select('id, convertido')
      .eq('cnpj', cnpj)
      .maybeSingle();

    if (leadExistente) {
      await admin
        .from('leads_consulta')
        .update({
          whatsapp,
          razao_social: dadosReceita.razaoSocial,
          nome_fantasia: dadosReceita.nomeFantasia,
          uf: dadosReceita.uf,
          municipio: dadosReceita.municipio || null,
          cnae_principal: dadosReceita.cnaePrincipalDescricao || null,
          palavras_chave: palavras,
          total_encontrado: totalEncontrado,
          atualizado_em: agoraIso,
        })
        .eq('id', leadExistente.id);
    } else {
      await admin.from('leads_consulta').insert({
        cnpj,
        whatsapp,
        razao_social: dadosReceita.razaoSocial,
        nome_fantasia: dadosReceita.nomeFantasia,
        uf: dadosReceita.uf,
        municipio: dadosReceita.municipio || null,
        cnae_principal: dadosReceita.cnaePrincipalDescricao || null,
        palavras_chave: palavras,
        total_encontrado: totalEncontrado,
        convertido: false,
      });
    }

    return NextResponse.json({
      ok: true,
      abrangencia,
      empresa: {
        cnpj,
        razaoSocial: dadosReceita.razaoSocial,
        nomeFantasia: dadosReceita.nomeFantasia,
        uf: dadosReceita.uf,
        municipio: dadosReceita.municipio,
        cnaeDescricao: dadosReceita.cnaePrincipalDescricao,
        palavrasSugeridas: palavras,
      },
      totalEncontrado,
      oportunidades: itens,
    });
  } catch (err) {
    console.error('[Consulta Gratis] Erro:', err);
    return NextResponse.json(
      { error: 'Não foi possível concluir a consulta agora. Tente novamente.' },
      { status: 500 }
    );
  }
}