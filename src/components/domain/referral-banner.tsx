'use client';

import { useState } from 'react';
import { MaterialIcon } from '@/components/stitch/material-icon';

interface ReferralBannerProps {
  referralUrl: string;
  empresaNome: string;
  compact?: boolean;
}

export function ReferralBanner({ referralUrl, empresaNome, compact = false }: ReferralBannerProps) {
  const [copiado, setCopiado] = useState(false);

  const mensagemWhatsApp = encodeURIComponent(
    `Olá! Estou usando o *RastrearGov* na *${empresaNome}* para monitorar licitações e dispensas no PNCP com resumo por IA e alertas no WhatsApp. Dá para testar grátis usando o CNPJ da sua empresa:\n${referralUrl}`
  );
  const whatsappHref = `https://wa.me/?text=${mensagemWhatsApp}`;

  async function handleCopiar() {
    try {
      await navigator.clipboard.writeText(referralUrl);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 3000);
    } catch {
      setCopiado(false);
    }
  }

  if (compact) {
    return (
      <section className="rounded-2xl border border-blue-200 bg-linear-to-r from-blue-50 via-white to-emerald-50/70 p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-700 text-white">
            <MaterialIcon name="redeem" className="text-[20px]" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Indique o RastrearGov e ganhe benefícios
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Compartilhe seu link exclusivo com fornecedores e parceiros. A cada empresa indicada que ativar um plano, você ganha{' '}
              <strong className="text-slate-800">+15 dias grátis ou desconto na renovação</strong>.
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
          >
            <MaterialIcon name="share" className="text-[16px]" />
            <span>Indicar no WhatsApp</span>
          </a>
          <button
            type="button"
            onClick={handleCopiar}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            <MaterialIcon name={copiado ? 'check' : 'content_copy'} className="text-[16px]" />
            <span>{copiado ? 'Link copiado!' : 'Copiar link de indicação'}</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Programa de indicação"
      className="flex flex-col justify-between gap-3 rounded-xl border border-blue-200 bg-linear-to-r from-blue-50 via-white to-emerald-50/70 px-4 py-3.5 shadow-xs lg:flex-row lg:items-center"
    >
      <div className="flex items-start gap-3 sm:items-center">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-700 text-white">
          <MaterialIcon name="redeem" className="text-[20px]" />
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-bold text-slate-900">
              Conhece outra empresa que vende para o governo?
            </h2>
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
              Indique e ganhe +15 dias
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-600">
            Compartilhe seu link exclusivo. Quando uma empresa indicada ativar um plano, sua conta ganha 15 dias extras grátis.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
        >
          <MaterialIcon name="share" className="text-[16px]" />
          <span>Indicar no WhatsApp</span>
        </a>
        <button
          type="button"
          onClick={handleCopiar}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
        >
          <MaterialIcon name={copiado ? 'check' : 'content_copy'} className="text-[16px]" />
          <span>{copiado ? 'Link copiado!' : 'Copiar link'}</span>
        </button>
      </div>
    </section>
  );
}