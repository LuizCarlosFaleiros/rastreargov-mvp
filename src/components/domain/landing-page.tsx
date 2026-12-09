import Link from 'next/link';
import { BrandMark } from '@/components/stitch/brand-mark';
import { MaterialIcon } from '@/components/stitch/material-icon';
import { cx, primaryButtonClasses, secondaryButtonClasses } from '@/components/stitch/utils';
import { ConsultaGratisBox } from '@/components/domain/consulta-gratis-box';
import { formatarMoedaBRL } from '@/lib/format';

export interface PlanoLanding {
  slug: string;
  nome: string;
  descricao: string | null;
  preco_mensal: number;
  limite_perfis: number;
}

interface LandingPageProps {
  isAuthenticated: boolean;
  planos?: PlanoLanding[];
}

const PASSOS = [
  {
    numero: '01',
    icon: 'domain',
    titulo: 'Informe seu CNPJ e confirme o que vende',
    descricao:
      'O sistema identifica a atividade econômica da sua empresa, sugere produtos e serviços relevantes e permite ajustar cada palavra-chave.',
  },
  {
    numero: '02',
    icon: 'radar',
    titulo: 'Rastreamento contínuo no PNCP',
    descricao:
      'Nosso motor filtra diariamente novas licitações e dispensas, eliminando editais irrelevantes antes mesmo de acionar a inteligência artificial.',
  },
  {
    numero: '03',
    icon: 'chat',
    titulo: 'Resumo claro e alerta no WhatsApp',
    descricao:
      'Você recebe apenas o que combina com sua empresa: objeto resumido, valor estimado, prazo, exigências críticas e link oficial do edital.',
  },
];

const DIFERENCIAIS = [
  {
    icon: 'auto_awesome',
    titulo: 'Curadoria inteligente sem ruído',
    descricao:
      'Em vez de jogar centenas de PDFs no seu e-mail, a IA cruza o objeto do edital com o perfil da sua empresa e entrega um resumo direto ao ponto.',
  },
  {
    icon: 'warning',
    titulo: 'Exigências críticas em destaque',
    descricao:
      'Visita técnica obrigatória, pedido de amostra, atestado de capacidade técnica e exclusividade ME/EPP aparecem antes de você baixar o edital.',
  },
  {
    icon: 'bolt',
    titulo: 'Foco em dispensas e compras municipais',
    descricao:
      'Dispensas eletrônicas têm prazos curtos e menor concorrência. Chegar primeiro com o resumo pronto aumenta sua taxa de conversão.',
  },
  {
    icon: 'tune',
    titulo: 'Simples para o dono ou equipe comercial',
    descricao:
      'Sem telas complexas de pregoeiro. Você configura em 2 minutos, acompanha no painel e pausa ou ativa o WhatsApp quando quiser.',
  },
];

const SEGMENTOS = [
  { icon: 'ac_unit', label: 'Climatização, elétrica e manutenção predial' },
  { icon: 'cleaning_services', label: 'Material de limpeza, higiene e descartáveis' },
  { icon: 'computer', label: 'TI, redes, CFTV e locação de equipamentos' },
  { icon: 'health_and_safety', label: 'Saúde ocupacional (SST) e treinamentos NR' },
  { icon: 'directions_car', label: 'Peças automotivas, pneus e gestão de frota' },
  { icon: 'restaurant', label: 'Alimentação, cestas básicas e insumos hospitalares' },
];

const PLANOS_FALLBACK: PlanoLanding[] = [
  {
    slug: 'REGIONAL',
    nome: 'Regional',
    descricao: 'Monitoramento focado em 1 estado com alertas no WhatsApp.',
    preco_mensal: 197,
    limite_perfis: 2,
  },
  {
    slug: 'PRO_NACIONAL',
    nome: 'Pro Nacional',
    descricao: 'Monitoramento em todo o Brasil com múltiplos radares.',
    preco_mensal: 397,
    limite_perfis: 5,
  },
  {
    slug: 'CORPORATIVO',
    nome: 'Corporativo',
    descricao: 'Para equipes comerciais e assessorias com alto volume e multi-CNPJ.',
    preco_mensal: 697,
    limite_perfis: 15,
  },
];

export function LandingPage({ isAuthenticated, planos }: LandingPageProps) {
  const listaPlanos = planos && planos.length > 0 ? planos : PLANOS_FALLBACK;
  const primaryCtaHref = isAuthenticated ? '/dashboard' : '/cadastro';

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
              Diferenciais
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
                className="rounded px-3 py-2 font-label text-label-lg text-light-on-surface-variant transition-colors hover:bg-light-surface-container hover:text-light-on-surface"
              >
                Entrar
              </Link>
            ) : null}
            <Link
              href={primaryCtaHref}
              className={cx(primaryButtonClasses, 'px-4 py-2 text-label-lg')}
            >
              {isAuthenticated ? 'Ir para o Painel' : 'Testar Grátis'}
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Institucional + Consulta Gratuita por CNPJ */}
        <section className="relative overflow-hidden bg-linear-to-br from-institutional via-institutional to-institutional-end text-on-institutional">
          <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-10 px-gutter-md py-14 lg:grid-cols-12 lg:px-gutter-lg lg:py-20">
            {/* Coluna Esquerda */}
            <div className="flex min-w-0 flex-col gap-6 lg:col-span-7">
              <div className="inline-flex w-fit items-center gap-2 rounded-full border border-on-institutional/20 bg-institutional-surface/70 px-3.5 py-1.5 text-label-md text-institutional-muted">
                <MaterialIcon name="verified" className="text-[16px] text-success" />
                <span>Integrado ao PNCP • Conformidade Lei 14.133/2021</span>
              </div>

              <h1 className="font-headline text-3xl font-semibold tracking-tight text-balance sm:text-4xl lg:text-5xl">
                Seu radar inteligente de oportunidades em compras públicas.
              </h1>

              <p className="max-w-xl text-pretty text-base leading-relaxed text-institutional-muted sm:text-lg">
                Conhecemos sua empresa pelo CNPJ, identificamos o que ela vende e encontramos as
                licitações e dispensas que realmente fazem sentido — com resumo por IA direto no seu
                WhatsApp.
              </p>

              <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
                <Link
                  href={primaryCtaHref}
                  className="inline-flex items-center justify-center gap-2 rounded bg-light-surface px-6 py-3 font-label text-label-lg text-light-on-surface transition-colors hover:bg-light-surface-container"
                >
                  <span>{isAuthenticated ? 'Abrir Meu Painel' : 'Criar Conta Grátis'}</span>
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
                  Radares ilimitados no teste
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MaterialIcon name="check_circle" className="text-[16px] text-success" />
                  Descontos nos planos 3, 6 e 12 meses
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MaterialIcon name="check_circle" className="text-[16px] text-success" />
                  Links oficiais do PNCP
                </span>
              </div>
            </div>

            {/* Coluna Direita — Consulta Gratuita por CNPJ + WhatsApp */}
            <div className="flex min-w-0 flex-col gap-4 lg:col-span-5">
              <ConsultaGratisBox />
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
                Mais oportunidades públicas. Menos tempo procurando.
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
              <span className="font-label text-label-lg text-light-primary">DIFERENCIAIS</span>
              <h2 className="font-headline text-2xl font-semibold text-light-on-surface sm:text-3xl">
                Encontre licitações que combinam com sua empresa sem precisar de uma equipe técnica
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
                Alta recorrência em compras públicas municipais e estaduais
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

        {/* Planos (Sincronizados com o banco de dados) */}
        <section id="planos" className="bg-light-surface py-16 lg:py-20">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-gutter-md lg:px-gutter-lg">
            <div className="flex max-w-2xl flex-col gap-2">
              <span className="font-label text-label-lg text-light-primary">PLANOS TRANSPARENTES</span>
              <h2 className="font-headline text-2xl font-semibold text-light-on-surface sm:text-3xl">
                Escolha o alcance ideal para a sua operação
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Comece grátis com radares ilimitados no período de teste e aproveite descontos nos
                pacotes de 3, 6 e 12 meses.
              </p>
            </div>

            <div className="grid grid-cols-1 items-stretch gap-gutter-lg lg:grid-cols-3">
              {listaPlanos.map((plano, idx) => {
                const destaque =
                  String(plano.slug).toUpperCase().includes('PRO') || idx === 1;
                const isCorporativo = String(plano.slug).toUpperCase().includes('CORP');

                return (
                  <article
                    key={plano.slug}
                    className={cx(
                      'flex min-w-0 flex-col justify-between gap-6 rounded border p-gutter-lg',
                      destaque
                        ? 'border-light-primary bg-light-surface shadow-md ring-1 ring-light-primary/20'
                        : 'border-light-outline-subtle bg-light-surface-container-low/50',
                    )}
                  >
                    <div className="flex flex-col gap-4">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-headline text-headline-md text-light-on-surface">
                          {plano.nome}
                        </h3>
                        {destaque ? (
                          <span className="rounded-full bg-light-primary-container px-2.5 py-0.5 font-label text-label-md text-light-on-primary-container">
                            Mais escolhido
                          </span>
                        ) : null}
                      </div>

                      <div className="flex items-baseline gap-1">
                        <span className="font-headline text-3xl font-bold text-light-on-surface tabular-nums">
                          {formatarMoedaBRL(Number(plano.preco_mensal), false)}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          /mês
                        </span>
                      </div>

                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {plano.descricao}
                      </p>

                      <ul className="flex flex-col gap-2.5 border-t border-light-outline-subtle pt-4">
                        <li className="flex items-start gap-2 font-body text-body-sm text-light-on-surface">
                          <MaterialIcon
                            name="check"
                            className="mt-0.5 shrink-0 text-[16px] text-success"
                          />
                          <span>Até {plano.limite_perfis} radares/perfis ativos</span>
                        </li>
                        <li className="flex items-start gap-2 font-body text-body-sm text-light-on-surface">
                          <MaterialIcon
                            name="check"
                            className="mt-0.5 shrink-0 text-[16px] text-success"
                          />
                          <span>
                            {isCorporativo
                              ? 'Multi-CNPJ liberado para assessorias e grupos'
                              : '1 CNPJ vinculado por conta'}
                          </span>
                        </li>
                        <li className="flex items-start gap-2 font-body text-body-sm text-light-on-surface">
                          <MaterialIcon
                            name="check"
                            className="mt-0.5 shrink-0 text-[16px] text-success"
                          />
                          <span>Resumo executivo por IA e alertas no WhatsApp</span>
                        </li>
                        <li className="flex items-start gap-2 font-body text-body-sm text-light-on-surface">
                          <MaterialIcon
                            name="check"
                            className="mt-0.5 shrink-0 text-[16px] text-success"
                          />
                          <span>Desconto nos ciclos Trimestral, Semestral e Anual</span>
                        </li>
                      </ul>
                    </div>

                    <Link
                      href={isAuthenticated ? '/assinatura' : '/cadastro'}
                      className={cx(
                        destaque ? primaryButtonClasses : secondaryButtonClasses,
                        'w-full px-4 py-2.5 text-label-lg',
                      )}
                    >
                      {isAuthenticated ? `Assinar ${plano.nome}` : 'Testar grátis agora'}
                    </Link>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* CTA Final */}
        <section className="border-t border-light-outline-subtle bg-light-surface-container-low py-14">
          <div className="mx-auto flex w-full max-w-4xl flex-col items-center gap-5 px-gutter-md text-center lg:px-gutter-lg">
            <h2 className="font-headline text-2xl font-semibold text-light-on-surface sm:text-3xl">
              Descubra se existem licitações para os produtos e serviços que sua empresa oferece.
            </h2>
            <p className="max-w-xl font-body text-body-md text-light-on-surface-variant">
              Cadastre seu CNPJ em menos de 1 minuto, libere seu acesso de teste imediato e receba
              as melhores oportunidades no WhatsApp.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link
                href={primaryCtaHref}
                className={cx(primaryButtonClasses, 'px-6 py-3 text-label-lg')}
              >
                {isAuthenticated ? 'Abrir Meu Painel' : 'Consultar e Testar Gratuitamente'}
              </Link>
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
            <span>• Seu radar inteligente de oportunidades em compras públicas</span>
          </div>
          <span>© 2026 RastrearGov • Lei 14.133/2021 &amp; PNCP</span>
        </div>
      </footer>
    </div>
  );
}