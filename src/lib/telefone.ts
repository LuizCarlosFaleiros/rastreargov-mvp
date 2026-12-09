const DDDS_VALIDOS_BRASIL = new Set([
  '11', '12', '13', '14', '15', '16', '17', '18', '19',
  '21', '22', '24', '27', '28',
  '31', '32', '33', '34', '35', '37', '38',
  '41', '42', '43', '44', '45', '46', '47', '48', '49',
  '51', '53', '54', '55',
  '61', '62', '63', '64', '65', '66', '67', '68', '69',
  '71', '73', '74', '75', '77', '79',
  '81', '82', '83', '84', '85', '86', '87', '88', '89',
  '91', '92', '93', '94', '95', '96', '97', '98', '99',
]);

const SEQUENCIAS_INVALIDAS = new Set([
  '01234567',
  '12345678',
  '23456789',
  '98765432',
  '87654321',
  '76543210',
]);

/**
 * Valida e normaliza telefone brasileiro para E.164 (ex.: 5516993438033).
 * Aceita celular (11 dígitos: DDD + 9[5-9]XXXXXXX) ou fixo comercial (10 dígitos: DDD + [2-5]XXXXXXX),
 * bloqueando DDDs inexistentes e números fictícios (99999-9999, 91234-1234, 91234-5678).
 */
export function normalizarTelefoneBrasilE164(raw: unknown): string | null {
  const digitos = String(raw ?? '').replace(/\D/g, '');
  if (!digitos) return null;

  let local = digitos;
  if (local.startsWith('55') && (local.length === 12 || local.length === 13)) {
    local = local.slice(2);
  }

  if (local.length !== 10 && local.length !== 11) return null;

  const ddd = local.slice(0, 2);
  if (!DDDS_VALIDOS_BRASIL.has(ddd)) return null;

  const numero = local.slice(2);

  // Bloqueia todos os dígitos iguais após o DDD (ex.: 999999999)
  if (/^(\d)\1+$/.test(numero)) return null;

  if (numero.length === 9) {
    // Regra Anatel SMP: celular começa com 9 seguido de dígito 5 a 9
    if (!/^9[5-9]\d{7}$/.test(numero)) return null;

    const oitoDigitos = numero.slice(1);
    // Bloqueia blocos espelhados (ex.: 1234-1234) e sequências óbvias (ex.: 1234-5678)
    if (/^(\d{4})\1$/.test(oitoDigitos)) return null;
    if (SEQUENCIAS_INVALIDAS.has(oitoDigitos)) return null;
  } else {
    // Telefone fixo comercial (WhatsApp Business): começa com 2, 3, 4 ou 5
    if (!/^[2-5]\d{7}$/.test(numero)) return null;
    if (/^(\d{4})\1$/.test(numero)) return null;
    if (SEQUENCIAS_INVALIDAS.has(numero)) return null;
  }

  return `55${local}`;
}

export function formatarTelefoneInput(raw: string): string {
  const d = raw.replace(/\D/g, '');
  const semPais = d.startsWith('55') && (d.length === 12 || d.length === 13) ? d.slice(2) : d;
  const lim = semPais.slice(0, 11);
  if (lim.length <= 2) return lim;
  if (lim.length <= 6) return `(${lim.slice(0, 2)}) ${lim.slice(2)}`;
  if (lim.length <= 10) return `(${lim.slice(0, 2)}) ${lim.slice(2, 6)}-${lim.slice(6)}`;
  return `(${lim.slice(0, 2)}) ${lim.slice(2, 7)}-${lim.slice(7)}`;
}