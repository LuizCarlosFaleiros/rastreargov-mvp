import Link from 'next/link';
import { BrandMark } from '@/components/stitch/brand-mark';
import { MaterialIcon } from '@/components/stitch/material-icon';
import { cx, primaryButtonClasses, secondaryButtonClasses } from '@/components/stitch/utils';

interface LandingPageProps {
  isAuthenticated: boolean;
}

const PASSOS = [
  {
    numero: '01',
    icon: 'tune',
    titulo: 'Configure seu perfil em 2 minutos',
    descricao:
      'Informe palavras-chave positivas, termos para excluir, estados ou municípios (IBGE) e a faixa de valor que faz sentido para sua empresa.',
  },
  {
    numero: '02',
    icon: 'radar',
    titulo: 'Coleta contínua no PNCP e portais locais',
    descricao:
      'Nosso motor rastreia novas licitações e dispensas automaticamente, filtrando ruído antes mesmo de acionar a inteligência artificial.',
  },
  {
    numero: '03',
    icon: 'chat',
    titulo: 'Resumo por IA e alerta no WhatsApp',
    descricao:
      'Você recebe apenas o que tem alta aderência: objeto resumido, valor estimado, prazo limite, exigências críticas e link oficial do edital.',
  },
];

const DIFERENCIAIS = [
  {
    icon: 'auto_awesome',
    titulo: 'Resumo executivo sem alucinação',
    descricao:
      'IA calibrada em temperatura zero com validação estrita de schema. Se o valor for sigiloso ou a data não constar no edital, o sistema informa com transparência.',
  },
  {
    icon: 'warning',
    titulo: 'Exigências críticas em destaque',
    descricao:
      'Visita técnica obrigatória, pedido de amostra em 48h, atestado de capacidade técnica e exclusividade ME/EPP aparecem antes de você abrir o PDF.',
  },
  {
    icon: 'bolt',
    titulo: 'Foco em dispensas e compras municipais',
    descricao:
      'Dispensas eletrônicas têm prazos curtos e menor concorrência. Chegar primeiro com o resumo pronto aumenta drasticamente sua taxa de conversão.',
  },
  {
    icon: 'verified_user',
    titulo: 'Segurança multi-tenant e conformidade LGPD',
    descricao:
      'Seus perfis, notas internas e funil comercial ficam isolados por empresa no banco de dados (RLS), com controle de opt-in e descadastro imediato no WhatsApp.',
  },
];

const SEGMENTOS = [
  { icon: 'ac_unit', label: 'Climatização, elétrica e manutenção predial' },
  { icon: 'cleaning_services', label: 'Material de limpeza, higiene e descartáveis' },
  { icon: 'computer', label: 'TI, redes, CFTV e locação de equipamentos' },
  { icon: 'health_and_safety', label: 'Saúde ocupacional (SST) e treinamentos NR' },
  { icon: 'directions_car', label: 'Peças automotivas, pneus e gestão de frota' },
];

const PLANOS = [
  {
    nome: 'Radar Regional',
    preco: 'R$ 97',
    periodo: '/mês',
    descricao: 'Ideal para fornecedores focados em São Paulo ou em uma região específica.',
    destaque: false,
    itens: [
      '1 estado (SP) ou municípios selecionados',
      'Até 10 palavras-chave monitoradas',
      'Alertas no WhatsApp (1 número)',
      'Até 30 resumos executivos por IA/mês',
      'Painel web com funil de oportunidades',
    ],
    ctaLabel: 'Começar no Regional',
    ctaHref: '/login',
  },
  {
    nome: 'Radar Pro Nacional',
    preco: 'R$ 197',
    periodo: '/mês',
    descricao: 'Para empresas que disputam pregões e dispensas em todo o país.',
    destaque: true,
    itens: [
      'Todo o Brasil (PNCP) + portais municipais SP',
      'Até 30 palavras-chave positivas e negativas',
      'Até 3 números de WhatsApp conectados',
      'Resumos por IA com prioridade de processamento',
      'Alertas imediatos para Dispensas de Licitação',
    ],
    ctaLabel: 'Assinar Radar Pro',
    ctaHref: '/login',
  },
  {
    nome: 'Radar Corporativo',
    preco: 'R$ 347',
    periodo: '/mês',
    descricao: 'Operações comerciais com equipe de licitação e múltiplos CNPJs.',
    destaque: false,
    itens: [
      'Abrangência nacional + multi-CNPJ',
      'Palavras-chave e perfis ilimitados',
      'Alertas roteados para vendedores/equipe',
      'Notas internas e gestão completa de funil',
      'Suporte prioritário na calibração de perfis',
    ],
    ctaLabel: 'Falar com Especialista',
    ctaHref: 'mailto:contato@rastreargov.com.br?subject=Plano%20Corporativo%20RastrearGov',
  },
];

export function LandingPage({ isAuthenticated }: LandingPageProps) {
  const primaryCtaHref = isAuthenticated ? '/dashboard' : '/login';
  const primaryCtaLabel = isAuthenticated ? 'Ir para o Painel' : 'Acessar Painel';

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-light-surface font-body text-light-on-surface antialiased">
      {/* Navegação Superior */}
      <header className="sticky top-0 z-30 border-b border-light-outline-subtle bg-light-surface/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-gutter-md py-3.5 lg:px-gutter-lg">
          <Link href="/" className="flex items-center gap-gutter-sm">
            <span className="flex h-8 w-8 items-center justify-center rounded bg-light-primary text-light-on-primary">
              <BrandMark className="h-4 w-4" strokeWidth={2.2} midRingOpacity={0.75} />
            </span>
            <span className="font-title text-title-md tracking-tight text-light-on-surface">
              RastrearGov
            </span>
          </Link>

          <nav aria-label="Seções da página" className="hidden items-center gap-6 md:flex">
            <a
              href="#como-funciona"
              className="font-label text-body-sm text-light-on-surface-variant transition-colors hover:text-light-on-surface"
            >
              Como funciona
            </a>
            <a
              href="#recursos"
              className="font-label text-body-sm text-light-on-surface-variant transition-colors hover:text-light-on-surface"
            >
              Recursos
            </a>
            <a
              href="#segmentos"
              className="font-label text-body-sm text-light-on-surface-variant transition-colors hover:text-light-on-surface"
            >
              Segmentos
            </a>
            <a
              href="#planos"
              className="font-label text-body-sm text-light-on-surface-variant transition-colors hover:text-light-on-surface"
            >
              Planos
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            {!isAuthenticated ? (
              <Link
                href="/login"
                className={cx(
                  secondaryButtonClasses,
                  'hidden px-4 py-2 text-label-lg sm:inline-flex',
                )}
              >
                Entrar
              </Link>
            ) : null}
            <Link
              href={primaryCtaHref}
              className={cx(primaryButtonClasses, 'px-4 py-2 text-label-lg')}
            >
              {primaryCtaLabel}
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Institucional */}
        <section className="relative overflow-hidden bg-linear-to-br from-institutional via-institutional to-institutional-end text-on-institutional">
          <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-10 px-gutter-md py-16 lg:grid-cols-12 lg:px-gutter-lg lg:py-24">
            {/* Coluna Esquerda */}
            <div className="flex min-w-0 flex-col gap-6 lg:col-span-7">
              <div className="inline-flex w-fit items-center gap-2 rounded-full border border-on-institutional/20 bg-institutional-surface/70 px-3.5 py-1.5 text-label-md text-institutional-muted">
                <MaterialIcon name="verified" className="text-[16px] text-success" />
                <span>Integrado ao PNCP • Conformidade Lei 14.133/2021</span>
              </div>

              <h1 className="font-headline text-3xl font-semibold tracking-tight text-balance sm:text-4xl lg:text-5xl">
                Monitore licitações e dispensas de SP e do Brasil sem perder horas lendo editais.
              </h1>

              <p className="max-w-xl text-pretty text-base leading-relaxed text-institutional-muted sm:text-lg">
                O RastrearGov cruza diariamente oportunidades oficiais com o perfil da sua empresa,
                gera um resumo executivo por IA com exigências críticas e envia os melhores matches
                direto no seu WhatsApp.
              </p>

              <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
                <Link
                  href={primaryCtaHref}
                  className="inline-flex items-center justify-center gap-2 rounded bg-light-surface px-6 py-3 font-label text-label-lg text-light-on-surface transition-colors hover:bg-light-surface-container"
                >
                  <span>{isAuthenticated ? 'Abrir Meu Painel' : 'Testar Acesso Piloto'}</span>
                  <MaterialIcon name="arrow_forward" className="text-[18px]" />
                </Link>
                <a
                  href="#planos"
                  className="inline-flex items-center justify-center gap-2 rounded border border-on-institutional/25 bg-institutional-surface/50 px-6 py-3 font-label text-label-lg text-on-institutional transition-colors hover:bg-institutional-surface"
                >
                  <span>Ver planos e valores</span>
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-body-sm text-institutional-muted">
                <span className="inline-flex items-center gap-1.5">
                  <MaterialIcon name="check_circle" className="text-[16px] text-success" />
                  Setup em 2 minutos
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MaterialIcon name="check_circle" className="text-[16px] text-success" />
                  Sem fidelidade
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MaterialIcon name="check_circle" className="text-[16px] text-success" />
                  Links oficiais auditáveis
                </span>
              </div>
            </div>

            {/* Coluna Direita — Prévia real do Radar + Alerta WhatsApp */}
            <div className="flex min-w-0 flex-col gap-4 lg:col-span-5">
              <div className="rounded-lg border border-light-outline-subtle bg-light-surface p-5 text-light-on-surface shadow-xl">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-subtle pb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-success-container px-2.5 py-1 font-label text-label-md text-on-success-container">
                      <MaterialIcon name="auto_awesome" className="text-[14px]" />
                      95% Aderência
                    </span>
                    <span className="inline-flex items-center rounded border border-light-outline-subtle bg-light-surface-container px-2.5 py-1 font-label text-label-md text-light-on-surface-variant">
                      Pregão Eletrônico
                    </span>
                  </div>
                  <span className="font-label text-label-md text-light-outline tabular-nums">
                    Processo 82/2026
                  </span>
                </div>

                <div className="mt-3.5 flex flex-col gap-2.5">
                  <h2 className="font-title text-title-md text-light-on-surface">
                    Município de Nhandeara — SP
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Registro de Preços para futura e eventual aquisição de aparelhos de
                    ar-condicionado split para unidades municipais.
                  </p>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <span className="inline-flex items-center gap-1 rounded bg-warning-container px-2.5 py-1 font-label text-label-md text-on-warning-container">
                      <MaterialIcon name="warning" className="text-[14px]" />
                      Exige atestado técnico
                    </span>
                    <span className="inline-flex items-center gap-1 rounded bg-warning-container px-2.5 py-1 font-label text-label-md text-on-warning-container">
                      <MaterialIcon name="schedule" className="text-[14px]" />
                      Prazo curto de entrega
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-light-outline-subtle pt-3.5">
                  <div>
                    <span className="block font-label text-label-md text-light-outline">
                      Valor Estimado
                    </span>
                    <span className="font-headline text-lg font-semibold text-light-on-surface tabular-nums">
                      R$ 557.681,00
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded bg-success px-3 py-1.5 font-label text-label-md text-on-success">
                    <MaterialIcon name="chat" className="text-[15px]" />
                    Enviado no WhatsApp
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Como Funciona */}
        <section
          id="como-funciona"
          className="border-b border-light-outline-subtle bg-light-surface-container-low py-16 lg:py-20"
        >
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-gutter-md lg:px-gutter-lg">
            <div className="flex max-w-2xl flex-col gap-2">
              <span className="font-label text-label-lg text-light-primary">COMO FUNCIONA</span>
              <h2 className="font-headline text-2xl font-semibold text-light-on-surface sm:text-3xl">
                Da publicação do edital ao seu WhatsApp em 3 etapas automáticas
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-gutter-lg md:grid-cols-3">
              {PASSOS.map((passo) => (
                <article
                  key={passo.numero}
                  className="flex min-w-0 flex-col gap-3 rounded border border-light-outline-subtle bg-light-surface p-gutter-lg"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded bg-light-primary-container text-light-on-primary-container">
                      <MaterialIcon name={passo.icon} className="text-[20px]" />
                    </span>
                    <span className="font-headline text-headline-md text-light-outline tabular-nums">
                      {passo.numero}
                    </span>
                  </div>
                  <h3 className="font-title text-title-md text-light-on-surface">{passo.titulo}</h3>
                  <p className="text-pretty font-body text-body-md text-light-on-surface-variant">
                    {passo.descricao}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Recursos / Diferenciais */}
        <section id="recursos" className="border-b border-light-outline-subtle bg-light-surface py-16 lg:py-20">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-gutter-md lg:px-gutter-lg">
            <div className="flex max-w-2xl flex-col gap-2">
              <span className="font-label text-label-lg text-light-primary">ENGENHARIA B2B</span>
              <h2 className="font-headline text-2xl font-semibold text-light-on-surface sm:text-3xl">
                Feito para quem precisa de precisão comercial, não de centenas de PDFs irrelevantes
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-gutter-lg md:grid-cols-2">
              {DIFERENCIAIS.map((item) => (
                <article
                  key={item.titulo}
                  className="flex min-w-0 items-start gap-4 rounded border border-light-outline-subtle bg-light-surface-container-low/60 p-gutter-lg"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-light-primary text-light-on-primary">
                    <MaterialIcon name={item.icon} className="text-[20px]" />
                  </span>
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <h3 className="font-title text-title-md text-light-on-surface">{item.titulo}</h3>
                    <p className="text-pretty font-body text-body-md text-light-on-surface-variant">
                      {item.descricao}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Segmentos Atendidos */}
        <section
          id="segmentos"
          className="border-b border-light-outline-subtle bg-light-surface-container-low py-14 lg:py-16"
        >
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-gutter-md lg:px-gutter-lg">
            <div className="flex flex-col gap-2">
              <span className="font-label text-label-lg text-light-primary">SEGMENTOS PRIORITÁRIOS</span>
              <h2 className="font-headline text-2xl font-semibold text-light-on-surface">
                Alta recorrência em compras públicas municipais
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {SEGMENTOS.map((seg) => (
                <div
                  key={seg.label}
                  className="flex items-center gap-3 rounded border border-light-outline-subtle bg-light-surface px-4 py-3.5"
                >
                  <MaterialIcon name={seg.icon} className="shrink-0 text-[20px] text-light-primary" />
                  <span className="font-label text-body-sm text-light-on-surface">{seg.label}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Planos */}
        <section id="planos" className="bg-light-surface py-16 lg:py-20">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-gutter-md lg:px-gutter-lg">
            <div className="flex max-w-2xl flex-col gap-2">
              <span className="font-label text-label-lg text-light-primary">PLANOS TRANSPARENTES</span>
              <h2 className="font-headline text-2xl font-semibold text-light-on-surface sm:text-3xl">
                Escolha o alcance ideal para a sua operação
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Comece validando oportunidades reais na sua região e escale para todo o Brasil
                quando quiser.
              </p>
            </div>

            <div className="grid grid-cols-1 items-stretch gap-gutter-lg lg:grid-cols-3">
              {PLANOS.map((plano) => (
                <article
                  key={plano.nome}
                  className={cx(
                    'flex min-w-0 flex-col justify-between gap-6 rounded border p-gutter-lg',
                    plano.destaque
                      ? 'border-light-primary bg-light-surface shadow-md ring-1 ring-light-primary/20'
                      : 'border-light-outline-subtle bg-light-surface-container-low/50',
                  )}
                >
                  <div className="flex flex-col gap-4">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-headline text-headline-md text-light-on-surface">
                        {plano.nome}
                      </h3>
                      {plano.destaque ? (
                        <span className="rounded-full bg-light-primary-container px-2.5 py-0.5 font-label text-label-md text-light-on-primary-container">
                          Mais escolhido
                        </span>
                      ) : null}
                    </div>

                    <div className="flex items-baseline gap-1">
                      <span className="font-headline text-3xl font-bold text-light-on-surface tabular-nums">
                        {plano.preco}
                      </span>
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        {plano.periodo}
                      </span>
                    </div>

                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      {plano.descricao}
                    </p>

                    <ul className="flex flex-col gap-2.5 border-t border-light-outline-subtle pt-4">
                      {plano.itens.map((item) => (
                        <li
                          key={item}
                          className="flex items-start gap-2 font-body text-body-sm text-light-on-surface"
                        >
                          <MaterialIcon
                            name="check"
                            className="mt-0.5 shrink-0 text-[16px] text-success"
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    href={isAuthenticated && plano.ctaHref === '/login' ? '/dashboard' : plano.ctaHref}
                    className={cx(
                      plano.destaque ? primaryButtonClasses : secondaryButtonClasses,
                      'w-full px-4 py-2.5 text-label-lg',
                    )}
                  >
                    {plano.ctaLabel}
                  </Link>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* CTA Final */}
        <section className="border-t border-light-outline-subtle bg-light-surface-container-low py-14">
          <div className="mx-auto flex w-full max-w-4xl flex-col items-center gap-5 px-gutter-md text-center lg:px-gutter-lg">
            <h2 className="font-headline text-2xl font-semibold text-light-on-surface sm:text-3xl">
              Pronto para descobrir o que as prefeituras estão comprando hoje?
            </h2>
            <p className="max-w-xl font-body text-body-md text-light-on-surface-variant">
              Acesse o painel do RastrearGov, configure suas palavras-chave e acompanhe os editais
              mais aderentes ao seu negócio com clareza.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link
                href={primaryCtaHref}
                className={cx(primaryButtonClasses, 'px-6 py-3 text-label-lg')}
              >
                {primaryCtaLabel}
              </Link>
              <a
                href="mailto:contato@rastreargov.com.br?subject=Demonstracao%20RastrearGov"
                className={cx(secondaryButtonClasses, 'px-6 py-3 text-label-lg')}
              >
                Solicitar demonstração
              </a>
            </div>
          </div>
        </section>
      </main>

      {/* Rodapé */}
      <footer className="border-t border-light-outline-subtle bg-light-surface py-8">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-4 px-gutter-md text-body-sm text-light-on-surface-variant sm:flex-row lg:px-gutter-lg">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded bg-light-primary text-light-on-primary">
              <BrandMark className="h-3.5 w-3.5" strokeWidth={2.2} midRingOpacity={0.75} />
            </span>
            <span className="font-label text-light-on-surface">RastrearGov</span>
            <span>• Radar Inteligente de Licitações Municipais</span>
          </div>
          <span>© 2026 RastrearGov • Lei 14.133/2021 &amp; PNCP</span>
        </div>
      </footer>
    </div>
  );
}