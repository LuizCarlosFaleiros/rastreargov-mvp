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
    `Olá! Estou usando o *RastrearGov* na *${empresaNome}* para acompanhar licitações e dispensas no PNCP com resumo por IA e alertas no WhatsApp. Dá para consultar o CNPJ gratuitamente por aqui:\n${referralUrl}`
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
      <section className="rounded-2xl border border-blue-200 bg-linear-to-r from-blue-50/90 via-indigo-50/50 to-slate-50 p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-700 text-white">
            <MaterialIcon name="handshake" className="text-[20px]" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Tem um amigo empresário que vende ou pretende vender para o governo?
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Compartilhe o <strong>RastrearGov</strong> com parceiros e fornecedores. Eles podem consultar o CNPJ gratuitamente e receber oportunidades abertas direto no WhatsApp.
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
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-blue-50"
          >
            <MaterialIcon name={copiado ? 'check' : 'content_copy'} className="text-[16px]" />
            <span>{copiado ? 'Link copiado!' : 'Copiar link de convite'}</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Indique o RastrearGov"
      className="mb-4 flex flex-col justify-between gap-3 rounded-xl border border-blue-200/90 bg-linear-to-r from-blue-50/90 via-indigo-50/50 to-slate-50 px-4 py-3 shadow-xs lg:flex-row lg:items-center"
    >
      <div className="flex items-start gap-3 sm:items-center">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-700 text-white">
          <MaterialIcon name="handshake" className="text-[18px]" />
        </div>
        <div className="min-w-0">
          <h2 className="text-xs font-bold text-slate-900 sm:text-sm">
            Tem um amigo empresário que vende ou pretende vender para o governo?
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Indique o RastrearGov para parceiros e fornecedores — eles podem consultar o CNPJ grátis e acompanhar editais pelo WhatsApp.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
        >
          <MaterialIcon name="share" className="text-[15px]" />
          <span>Indicar no WhatsApp</span>
        </a>
        <button
          type="button"
          onClick={handleCopiar}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-blue-50"
        >
          <MaterialIcon name={copiado ? 'check' : 'content_copy'} className="text-[15px]" />
          <span>{copiado ? 'Link copiado!' : 'Copiar link'}</span>
        </button>
      </div>
    </section>
  );
}