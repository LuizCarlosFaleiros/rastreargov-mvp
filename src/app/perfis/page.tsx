import Link from 'next/link';
import { DashboardShell } from '@/components/domain/dashboard-shell';
import {
  PerfisMonitoramentoScreen,
  type MonitoringProfileValues,
  type WhatsAppAlertValues,
  type WhatsAppPreview,
} from '@/components/stitch/perfis-monitoramento-screen';
import type { SelectOption } from '@/components/stitch/types';
import { requireAuthContext } from '@/lib/supabase/auth';
import { createClient } from '@/lib/supabase/server';
import { formatarMoedaBRL } from '@/lib/format';
import { obterLimitePerfisPlano } from '@/lib/planos-limites';
import {
  enviarAlertaTesteWhatsAppAction,
  excluirPerfilAction,
  salvarPerfilAction,
} from '@/actions/perfis';
import type { ResumoIA } from '@/lib/schemas/oportunidade';

export const dynamic = 'force-dynamic';

interface PerfisPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const AVAILABLE_UFS = [
  'SP', 'MG', 'RJ', 'PR', 'SC', 'RS', 'ES', 'BA', 'GO', 'DF',
  'MS', 'MT', 'PE', 'CE', 'PA', 'AM', 'MA', 'PB', 'RN', 'AL',
  'SE', 'PI', 'RO', 'TO', 'AC', 'AP', 'RR',
];

const MIN_SCORE_OPTIONS: SelectOption[] = [
  { value: '50', label: '≥ 50% — Mais volume de oportunidades' },
  { value: '60', label: '≥ 60% — Equilíbrio recomendado' },
  { value: '70', label: '≥ 70% — Apenas alta aderência' },
  { value: '85', label: '≥ 85% — Somente aderência máxima' },
];

export default async function PerfisPage({ searchParams }: PerfisPageProps) {
  const auth = await requireAuthContext();
  const params = await searchParams;

  const isNovo = params.novo === '1';
  const idSelecionado = typeof params.id === 'string' ? params.id : undefined;
  const sucesso = typeof params.sucesso === 'string' ? params.sucesso : null;
  const erro = typeof params.erro === 'string' ? params.erro : null;
  const testeSucesso = typeof params.teste_sucesso === 'string' ? params.teste_sucesso : null;
  const testeErro = typeof params.teste_erro === 'string' ? params.teste_erro : null;

  const supabase = await createClient();

  const [{ data: todosPerfis }, { data: topMatch }, limitePlano] = await Promise.all([
    supabase
      .from('perfis_monitoramento')
      .select('*')
      .eq('tenant_id', auth.tenantId)
      .order('atualizado_em', { ascending: false }),
    supabase
      .from('matches_oportunidades')
      .select('score_aderencia, resumo_ia_json, oportunidades(nome_orgao, municipio_nome, uf, valor_estimado, valor_sigiloso, url_oficial)')
      .eq('tenant_id', auth.tenantId)
      .order('score_aderencia', { ascending: false, nullsFirst: false })
      .limit(1)
      .maybeSingle(),
    obterLimitePerfisPlano(supabase, auth.empresa.plano),
  ]);

  const listaPerfis = todosPerfis ?? [];
  const totalAtivos = listaPerfis.filter((p) => p.ativo).length;

  const emTrialValido =
    auth.empresa.statusAssinatura === 'trial' && !auth.acessoBloqueado;

  const atingiuLimitePago = !emTrialValido && !auth.isSuperAdmin && totalAtivos >= limitePlano;

  const quotaBadgeLabel = emTrialValido
    ? `${totalAtivos} ${totalAtivos === 1 ? 'radar ativo' : 'radares ativos'} • Ilimitado no teste`
    : auth.isSuperAdmin
      ? `${totalAtivos} radares ativos • Super Admin`
      : `Radares ativos: ${totalAtivos} de ${limitePlano} do seu plano`;

  const perfilAtivo = isNovo
    ? null
    : (idSelecionado ? listaPerfis.find((p) => p.id === idSelecionado) : null) ??
      listaPerfis[0] ??
      null;

  const ufsSalvas = (perfilAtivo?.ufs as string[] | null) ?? ['SP'];
  const isNacional = perfilAtivo ? ufsSalvas.length === 0 : false;

  const profile: MonitoringProfileValues = {
    id: perfilAtivo?.id,
    name: perfilAtivo?.nome_perfil ?? 'Novo Perfil de Monitoramento',
    active: perfilAtivo?.ativo ?? true,
    positiveKeywords: (perfilAtivo?.palavras_positivas as string[] | null) ?? [],
    negativeKeywords: (perfilAtivo?.palavras_negativas as string[] | null) ?? [],
    nationwide: isNacional,
    ufs: isNacional ? [] : ufsSalvas,
    municipalities: ((perfilAtivo?.codigos_ibge as string[] | null) ?? []).join(', '),
    minValue: perfilAtivo?.valor_minimo != null ? String(perfilAtivo.valor_minimo) : '',
    maxValue: perfilAtivo?.valor_maximo != null ? String(perfilAtivo.valor_maximo) : '',
  };

  const alerts: WhatsAppAlertValues = {
    channelActive: Boolean(perfilAtivo?.whatsapp_opt_in && perfilAtivo?.whatsapp_destino),
    phone: perfilAtivo?.whatsapp_destino ?? '',
    minScore: '70',
    dailyDigest: true,
    immediateDispensas: true,
  };

  let preview: WhatsAppPreview | null = null;
  if (topMatch) {
    const opRaw = topMatch.oportunidades as unknown as
      | Record<string, unknown>
      | Array<Record<string, unknown>>
      | null;
    const op = Array.isArray(opRaw) ? opRaw[0] : opRaw;
    const resumo = topMatch.resumo_ia_json as ResumoIA | null;

    if (op) {
      preview = {
        headerLabel: `RastrearGov • ${topMatch.score_aderencia ?? 95}% Aderência`,
        timeLabel: '08:00',
        orgaoLabel: `${String(op.nome_orgao ?? '')} (${String(op.municipio_nome ?? op.uf ?? '')})`,
        valueLabel: formatarMoedaBRL(
          op.valor_estimado as number | null,
          Boolean(op.valor_sigiloso)
        ),
        summary: resumo?.resumo_executivo ?? 'Oportunidade compatível com seu perfil.',
        linkLabel: String(op.url_oficial ?? 'https://pncp.gov.br'),
      };
    }
  }

  return (
    <DashboardShell auth={auth} activeKey="perfis">
      {erro ? (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {erro}
        </div>
      ) : null}

      {sucesso ? (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {sucesso}
        </div>
      ) : null}

      {listaPerfis.length > 1 ? (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3">
          <span className="text-xs font-semibold uppercase text-slate-500">Seus radares:</span>
          {listaPerfis.map((item) => {
            const selecionado = !isNovo && perfilAtivo?.id === item.id;
            return (
              <Link
                key={item.id}
                href={`/perfis?id=${item.id}`}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  selecionado
                    ? 'bg-blue-700 text-white'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {item.nome_perfil} {item.ativo ? '' : '(Pausado)'}
              </Link>
            );
          })}
        </div>
      ) : null}

      <PerfisMonitoramentoScreen
        key={perfilAtivo?.id ?? 'novo-perfil'}
        profile={profile}
        alerts={alerts}
        availableUfs={AVAILABLE_UFS}
        minScoreOptions={MIN_SCORE_OPTIONS}
        preview={preview}
        saveAction={salvarPerfilAction}
        sendTestAlertAction={enviarAlertaTesteWhatsAppAction}
        deleteProfileAction={excluirPerfilAction}
        canDeleteProfile={listaPerfis.length > 1}
        newProfileHref={atingiuLimitePago ? '/assinatura' : '/perfis?novo=1'}
        newProfileLabel={atingiuLimitePago ? 'Upgrade para + Radares' : '+ Novo Perfil'}
        quotaBadgeLabel={quotaBadgeLabel}
        saveStatusMessage={erro ?? sucesso}
        testAlertStatusMessage={testeErro ?? testeSucesso}
      />
    </DashboardShell>
  );
}