import { NextRequest, NextResponse } from 'next/server';
import { consultarCnpjBrasilApi, limparCnpj, validarCnpj } from '@/lib/cnpj';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ cnpj: string }> }
) {
  const { cnpj: cnpjParam } = await params;
  const cnpj = limparCnpj(cnpjParam);

  if (!validarCnpj(cnpj)) {
    return NextResponse.json({ ok: false, error: 'CNPJ inválido.' }, { status: 400 });
  }

  const dados = await consultarCnpjBrasilApi(cnpj);
  if (!dados) {
    return NextResponse.json(
      { ok: false, error: 'CNPJ ainda não sincronizado nas bases públicas.' },
      { status: 404 }
    );
  }

  return NextResponse.json({ ok: true, dados });
}