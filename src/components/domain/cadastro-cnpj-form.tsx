'use client';

import { useEffect, useRef, useState } from 'react';
import { cadastrarContaTrialAction } from '@/actions/cadastro';
import {
  extrairPalavrasChaveCnae,
  formatarCnpj,
  limparCnpj,
  validarCnpj,
} from '@/lib/cnpj';

function formatarTelefone(raw: string): string {
  const d = raw.replace(/\D/g, '');
  const semPais = d.startsWith('55') && (d.length === 12 || d.length === 13) ? d.slice(2) : d;
  const lim = semPais.slice(0, 11);
  if (lim.length <= 2) return lim;
  if (lim.length <= 7) return `(${lim.slice(0, 2)}) ${lim.slice(2)}`;
  return `(${lim.slice(0, 2)}) ${lim.slice(2, 7)}-${lim.slice(7)}`;
}

interface CadastroCnpjFormProps {
  initialCnpj?: string;
  initialWhatsapp?: string;
}

export function CadastroCnpjForm({
  initialCnpj = '',
  initialWhatsapp = '',
}: CadastroCnpjFormProps) {
  const [cnpj, setCnpj] = useState(() => (initialCnpj ? formatarCnpj(initialCnpj) : ''));
  const [razaoSocial, setRazaoSocial] = useState('');
  const [nomeFantasia, setNomeFantasia] = useState('');
  const [uf, setUf] = useState('SP');
  const [cnaeDescricao, setCnaeDescricao] = useState('');
  const [palavrasSugeridas, setPalavrasSugeridas] = useState('');
  const [whatsapp, setWhatsapp] = useState(() =>
    initialWhatsapp ? formatarTelefone(initialWhatsapp) : ''
  );
  const [buscandoCnpj, setBuscandoCnpj] = useState(false);
  const [avisoCnpj, setAvisoCnpj] = useState<string | null>(null);
  const autoBuscouRef = useRef(false);

  async function consultarCnpjAutomatico(digitos: string) {
    if (!validarCnpj(digitos)) {
      setAvisoCnpj('CNPJ inválido. Confira os 14 números digitados.');
      return;
    }

    setBuscandoCnpj(true);
    try {
      const res = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${digitos}`);
      if (!res.ok) {
        setAvisoCnpj(
          'Não foi possível consultar o CNPJ automaticamente. Preencha o nome da empresa abaixo.'
        );
        return;
      }

      const data = (await res.json()) as {
        razao_social?: string;
        nome_fantasia?: string;
        uf?: string;
        cnae_fiscal_descricao?: string;
        cnaes_secundarios?: Array<{ descricao?: string }>;
      };

      const razao = String(data.razao_social ?? '').trim();
      const fantasia = String(data.nome_fantasia ?? '').trim();
      const ufApi = String(data.uf ?? '').trim().toUpperCase();
      const cnaePrincipal = String(data.cnae_fiscal_descricao ?? '').trim();
      const cnaesSec = (data.cnaes_secundarios ?? [])
        .map((c) => String(c.descricao ?? '').trim())
        .filter(Boolean)
        .slice(0, 4);

      if (razao) setRazaoSocial(razao);
      if (fantasia) setNomeFantasia(fantasia);
      if (/^[A-Z]{2}$/.test(ufApi)) setUf(ufApi);
      if (cnaePrincipal) setCnaeDescricao(cnaePrincipal);

      const termos = extrairPalavrasChaveCnae([cnaePrincipal, ...cnaesSec].filter(Boolean));
      if (termos.length > 0) {
        setPalavrasSugeridas((atual) => (atual.trim() ? atual : termos.join(', ')));
      }
    } catch {
      setAvisoCnpj(
        'Consulta automática indisponível no momento. Você pode preencher os dados manualmente.'
      );
    } finally {
      setBuscandoCnpj(false);
    }
  }

  useEffect(() => {
    if (autoBuscouRef.current) return;
    const digitos = limparCnpj(initialCnpj);
    if (digitos.length === 14) {
      autoBuscouRef.current = true;
      void consultarCnpjAutomatico(digitos);
    }
  }, [initialCnpj]);

  async function handleCnpjChange(valor: string) {
    const formatado = formatarCnpj(valor);
    setCnpj(formatado);
    setAvisoCnpj(null);

    const digitos = limparCnpj(formatado);
    if (digitos.length < 14) return;
    await consultarCnpjAutomatico(digitos);
  }

  return (
    <form action={cadastrarContaTrialAction} className="space-y-4">
      <input type="hidden" name="nome_fantasia" value={nomeFantasia} />
      <input type="hidden" name="uf" value={uf} />

      <div>
        <label htmlFor="cnpj" className="block text-sm font-medium text-slate-700">
          CNPJ da empresa *
        </label>
        <input
          id="cnpj"
          name="cnpj"
          type="text"
          inputMode="numeric"
          required
          value={cnpj}
          onChange={(e) => void handleCnpjChange(e.target.value)}
          placeholder="00.000.000/0001-00"
          className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
        />
        {buscandoCnpj ? (
          <p className="mt-1 text-xs text-blue-700">Consultando atividade econômica na Receita...</p>
        ) : null}
        {avisoCnpj ? (
          <p className="mt-1 text-xs text-amber-700">{avisoCnpj}</p>
        ) : (
          <p className="mt-1 text-xs text-slate-500">
            Usamos o CNPJ para identificar sua atividade e liberar 1 teste gratuito por empresa.
          </p>
        )}
      </div>

      <div>
        <label htmlFor="razao_social" className="block text-sm font-medium text-slate-700">
          Razão social ou nome da empresa *
        </label>
        <input
          id="razao_social"
          name="razao_social"
          type="text"
          required
          value={razaoSocial}
          onChange={(e) => setRazaoSocial(e.target.value)}
          placeholder="Ex.: Distribuidora Paulista Ltda"
          className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
        />
      </div>

      {cnaeDescricao ? (
        <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-3.5 text-xs text-slate-700">
          <p className="font-semibold text-blue-900">Atividade principal identificada:</p>
          <p className="mt-0.5 text-slate-700">{cnaeDescricao}</p>
        </div>
      ) : null}

      <div>
        <label htmlFor="palavras_sugeridas" className="block text-sm font-medium text-slate-700">
          Produtos ou serviços que você vende
        </label>
        <input
          id="palavras_sugeridas"
          name="palavras_sugeridas"
          type="text"
          value={palavrasSugeridas}
          onChange={(e) => setPalavrasSugeridas(e.target.value)}
          placeholder="Ex.: informatica, notebooks, manutencao, limpeza"
          className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
        />
        <p className="mt-1 text-xs text-slate-500">
          Sugerimos termos com base no seu CNAE, mas você pode editar livremente agora ou depois.
        </p>
      </div>

      <div>
        <label htmlFor="nome" className="block text-sm font-medium text-slate-700">
          Seu nome completo *
        </label>
        <input
          id="nome"
          name="nome"
          type="text"
          required
          placeholder="Ex.: João Silva"
          className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
        />
      </div>

      <div>
        <label htmlFor="email" className="block text-sm font-medium text-slate-700">
          E-mail corporativo ou pessoal válido *
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="voce@suaempresa.com.br"
          className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
        />
        <p className="mt-1 text-xs text-slate-500">
          Informe um e-mail real válido para acesso e assinatura (você poderá alterá-lo depois no painel).
        </p>
      </div>

      <div>
        <label htmlFor="senha" className="block text-sm font-medium text-slate-700">
          Senha *
        </label>
        <input
          id="senha"
          name="senha"
          type="password"
          required
          minLength={6}
          autoComplete="new-password"
          placeholder="Mínimo 6 caracteres"
          className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
        />
      </div>

      <div>
        <label htmlFor="whatsapp" className="block text-sm font-medium text-slate-700">
          WhatsApp para receber alertas <span className="font-normal text-slate-400">(opcional)</span>
        </label>
        <input
          id="whatsapp"
          name="whatsapp"
          type="tel"
          value={whatsapp}
          onChange={(e) => setWhatsapp(formatarTelefone(e.target.value))}
          placeholder="(16) 99999-9999"
          className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
        />
      </div>

      <button
        type="submit"
        className="w-full cursor-pointer rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-600/40"
      >
        Liberar meu teste gratuito agora
      </button>
    </form>
  );
}