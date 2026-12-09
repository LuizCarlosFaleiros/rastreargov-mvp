'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { formatarCnpj, limparCnpj, validarCnpj } from '@/lib/cnpj';
import { formatarTelefoneInput, normalizarTelefoneBrasilE164 } from '@/lib/telefone';
import { MaterialIcon } from '@/components/stitch/material-icon';

interface OportunidadeAmostra {
  id: string;
  orgao: string;
  local: string;
  modalidade: string;
  objeto: string;
  valorEstimado: number | null;
  valorSigiloso: boolean;
  dataEncerramento: string | null;
}

interface ResultadoConsulta {
  abrangencia: 'estado' | 'brasil';
  empresa: {
    cnpj: string;
    razaoSocial: string;
    nomeFantasia: string | null;
    uf: string;
    municipio: string;
    cnaeDescricao: string;
    palavrasSugeridas: string[];
  };
  totalEncontrado: number;
  oportunidades: OportunidadeAmostra[];
}

function formatarMoedaSimples(valor: number | null, sigiloso: boolean): string {
  if (sigiloso || valor === null) return 'Valor sigiloso';
  return Number(valor).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export function ConsultaGratisBox() {
  const [cnpj, setCnpj] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [resultado, setResultado] = useState<ResultadoConsulta | null>(null);

  async function handleConsultar(e: FormEvent) {
    e.preventDefault();
    setErro(null);

    if (!validarCnpj(cnpj)) {
      setErro('Informe um CNPJ válido com 14 dígitos.');
      return;
    }

    if (!normalizarTelefoneBrasilE164(whatsapp)) {
      setErro('Informe um número de WhatsApp real válido com DDD.');
      return;
    }

    setCarregando(true);

    try {
      const res = await fetch('/api/consulta-gratis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cnpj, whatsapp }),
      });

      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErro(data.error || 'Não foi possível realizar a consulta.');
        setResultado(null);
        return;
      }

      setResultado(data as ResultadoConsulta);
    } catch {
      setErro('Falha de conexão ao consultar. Tente novamente em instantes.');
    } finally {
      setCarregando(false);
    }
  }

  const cnpjDigitos = limparCnpj(cnpj);
  const whatsappDigitos = whatsapp.replace(/\D/g, '');
  const hrefCadastro = `/cadastro?cnpj=${encodeURIComponent(cnpjDigitos)}&whatsapp=${encodeURIComponent(whatsappDigitos)}`;

  return (
    <div className="rounded-xl border border-light-outline-subtle bg-light-surface p-5 text-light-on-surface shadow-xl sm:p-6">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-700">
        <MaterialIcon name="search" className="text-[16px]" />
        <span>Consulta Demonstrativa Gratuita</span>
      </div>

      <h2 className="mt-1.5 font-headline text-lg font-bold text-slate-900 sm:text-xl">
        Descubra se existem licitações para sua empresa
      </h2>
      <p className="mt-1 text-xs leading-relaxed text-slate-600">
        Identificamos sua atividade pelo CNPJ e cruzamos na hora com os editais abertos no PNCP.
      </p>

      <form onSubmit={handleConsultar} className="mt-4 space-y-3">
        <div>
          <label htmlFor="home_cnpj" className="block text-xs font-semibold text-slate-700">
            CNPJ da sua empresa
          </label>
          <input
            id="home_cnpj"
            type="text"
            inputMode="numeric"
            required
            value={cnpj}
            onChange={(e) => setCnpj(formatarCnpj(e.target.value))}
            placeholder="00.000.000/0001-00"
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>

        <div>
          <label htmlFor="home_whatsapp" className="block text-xs font-semibold text-slate-700">
            Seu WhatsApp com DDD
          </label>
          <input
            id="home_whatsapp"
            type="tel"
            inputMode="tel"
            required
            value={whatsapp}
            onChange={(e) => setWhatsapp(formatarTelefoneInput(e.target.value))}
            placeholder="(16) 99999-9999"
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>

        {erro ? (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {erro}
          </div>
        ) : null}

        <button
          type="submit"
          disabled={carregando}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span>{carregando ? 'Analisando seu CNPJ no PNCP...' : 'Consultar licitações grátis'}</span>
          {!carregando ? <MaterialIcon name="arrow_forward" className="text-[18px]" /> : null}
        </button>

        <p className="text-center text-[11px] text-slate-500">
          Usamos seu WhatsApp apenas para enviar a amostra das oportunidades. Sem spam.
        </p>
      </form>

      {resultado ? (
        <div className="mt-5 space-y-3.5 border-t border-slate-200 pt-4">
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
            <p className="text-xs font-bold text-emerald-900">
              {resultado.empresa.nomeFantasia || resultado.empresa.razaoSocial} ({resultado.empresa.uf})
            </p>
            {resultado.empresa.cnaeDescricao ? (
              <p className="mt-0.5 text-[11px] text-emerald-800">
                Atividade: {resultado.empresa.cnaeDescricao}
              </p>
            ) : null}
            <p className="mt-2 text-sm font-extrabold text-emerald-950">
              {resultado.totalEncontrado > 0
                ? `${resultado.totalEncontrado} licitações compatíveis encontradas ${
                    resultado.abrangencia === 'estado'
                      ? `em ${resultado.empresa.uf}`
                      : 'no Brasil'
                  }!`
                : 'Empresa identificada! Ative seu radar para personalizar suas palavras-chave.'}
            </p>
          </div>

          {resultado.oportunidades.length > 0 ? (
            <div className="space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Amostra das oportunidades abertas:
              </p>
              {resultado.oportunidades.map((op) => (
                <div
                  key={op.id}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="font-semibold text-slate-900">{op.local}</span>
                    <span className="rounded bg-blue-100 px-2 py-0.5 text-[10px] font-semibold text-blue-800">
                      {op.modalidade}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-slate-700">{op.objeto}</p>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] font-semibold text-slate-800">
                    <span>{formatarMoedaSimples(op.valorEstimado, op.valorSigiloso)}</span>
                    <span className="text-blue-700">Edital completo no teste grátis</span>
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          <Link
            href={hrefCadastro}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700"
          >
            <span>Desbloquear todos os editais no teste grátis</span>
            <MaterialIcon name="arrow_forward" className="text-[18px]" />
          </Link>
        </div>
      ) : null}
    </div>
  );
}