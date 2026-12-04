import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

import { randomBytes } from 'node:crypto';
import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const APP_URL = (process.env.NEXT_PUBLIC_APP_URL || 'https://rastreargov-mvp.vercel.app').replace(/\/$/, '');

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error('Variáveis NEXT_PUBLIC_SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY ausentes no .env.local.');
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

function normalizarTelefoneE164(raw: string): string | null {
  const digitos = raw.replace(/\D/g, '');
  if (!digitos) return null;
  if (digitos.length >= 10 && digitos.length <= 11) return `55${digitos}`;
  if (digitos.length >= 12 && digitos.length <= 15) return digitos;
  return null;
}

function gerarSenhaTemporaria(): string {
  return `Rg@${randomBytes(4).toString('hex')}`;
}

function parseLista(raw: string): string[] {
  return raw
    .split(/[,;]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

async function main() {
  const rl = createInterface({ input, output });

  console.log('\n====================================================');
  console.log('[RastrearGov] Onboarding Rápido de Cliente Piloto');
  console.log('====================================================\n');

  let tenantIdCriado: string | null = null;
  let authUserIdCriado: string | null = null;

  try {
    const razaoSocial = (await rl.question('Razão Social da empresa: ')).trim();
    if (!razaoSocial) throw new Error('Razão Social é obrigatória.');

    const nomeFantasia = (await rl.question('Nome Fantasia (Enter para repetir Razão Social): ')).trim() || razaoSocial;
    const planoInput = (await rl.question('Plano [regional | pro_nacional | corporativo] (padrão: regional): ')).trim().toLowerCase();
    const plano = (['regional', 'pro_nacional', 'corporativo'].includes(planoInput)
      ? planoInput
      : 'regional') as 'regional' | 'pro_nacional' | 'corporativo';

    const nomeUsuario = (await rl.question('Nome do responsável (login): ')).trim();
    if (!nomeUsuario) throw new Error('Nome do responsável é obrigatório.');

    const email = (await rl.question('E-mail de acesso: ')).trim().toLowerCase();
    if (!email || !email.includes('@')) throw new Error('E-mail inválido.');

    const senhaInput = (await rl.question('Senha inicial (Enter para gerar automática): ')).trim();
    const senha = senhaInput || gerarSenhaTemporaria();

    const nomePerfil = (await rl.question('Nome do perfil inicial (padrão: Radar Principal): ')).trim() || 'Radar Principal';
    const palavrasRaw = (await rl.question('Palavras-chave positivas (separadas por vírgula): ')).trim();
    const palavrasPositivas = parseLista(palavrasRaw);
    if (palavrasPositivas.length === 0) throw new Error('Informe ao menos 1 palavra-chave positiva.');

    const ufsRaw = (await rl.question('UFs de interesse (ex: SP,MG — padrão: SP): ')).trim();
    const ufs = parseLista(ufsRaw || 'SP').map((u) => u.toUpperCase()).filter((u) => /^[A-Z]{2}$/.test(u));

    const whatsappRaw = (await rl.question('WhatsApp com DDD para alertas (opcional, Enter para pular): ')).trim();
    const whatsappDestino = normalizarTelefoneE164(whatsappRaw);

    console.log('\nCriando estrutura no Supabase...');

    // 1. Criar tenant em trial
    const { data: tenant, error: errTenant } = await supabase
      .from('tenants')
      .insert({
        razao_social: razaoSocial,
        nome_fantasia: nomeFantasia,
        plano,
        status_assinatura: 'trial',
      })
      .select('id')
      .single();

    if (errTenant || !tenant) {
      throw new Error(`Erro ao criar tenant: ${errTenant?.message ?? 'desconhecido'}`);
    }
    tenantIdCriado = tenant.id;

    // 2. Criar usuário no Supabase Auth já confirmado
    const { data: authData, error: errAuth } = await supabase.auth.admin.createUser({
      email,
      password: senha,
      email_confirm: true,
      user_metadata: { nome: nomeUsuario },
    });

    if (errAuth || !authData.user) {
      throw new Error(`Erro ao criar usuário Auth: ${errAuth?.message ?? 'desconhecido'}`);
    }
    authUserIdCriado = authData.user.id;

    // 3. Vincular na tabela usuarios
    const { error: errUsuario } = await supabase.from('usuarios').insert({
      auth_user_id: authUserIdCriado,
      tenant_id: tenantIdCriado,
      nome: nomeUsuario,
      email,
      role: 'owner',
      ativo: true,
    });

    if (errUsuario) {
      throw new Error(`Erro ao vincular usuário: ${errUsuario.message}`);
    }

    // 4. Criar perfil de monitoramento inicial
    const { error: errPerfil } = await supabase.from('perfis_monitoramento').insert({
      tenant_id: tenantIdCriado,
      nome_perfil: nomePerfil,
      ativo: true,
      palavras_positivas: palavrasPositivas,
      palavras_negativas: [],
      ufs: ufs.length > 0 ? ufs : ['SP'],
      codigos_ibge: [],
      valor_minimo: null,
      valor_maximo: null,
      ...(whatsappDestino
        ? {
            whatsapp_destino: whatsappDestino,
            whatsapp_opt_in: true,
            whatsapp_opt_in_em: new Date().toISOString(),
          }
        : {}),
    });

    if (errPerfil) {
      throw new Error(`Erro ao criar perfil inicial: ${errPerfil.message}`);
    }

    console.log('\n✔ Cliente piloto provisionado com sucesso!');
    console.log('----------------------------------------------------');
    console.log('MENSAGEM PRONTA PARA ENVIAR NO WHATSAPP:');
    console.log('----------------------------------------------------');
    console.log(`Olá, ${nomeUsuario}! Seu acesso ao *RastrearGov* já está liberado para a *${nomeFantasia}*.\n`);
    console.log(`Acesse: ${APP_URL}/login`);
    console.log(`E-mail: ${email}`);
    console.log(`Senha temporária: ${senha}\n`);
    console.log(`Já deixamos seu radar ativo monitorando: *${palavrasPositivas.join(', ')}* (${(ufs.length > 0 ? ufs : ['SP']).join(', ')}).`);
    console.log('----------------------------------------------------\n');
  } catch (err) {
    console.error('\n✖ Falha no onboarding:', (err as Error).message);

   // Rollback limpo para não deixar lixo no banco
    if (authUserIdCriado) {
      try {
        await supabase.auth.admin.deleteUser(authUserIdCriado);
      } catch {}
    }
    if (tenantIdCriado) {
      try {
        await supabase.from('tenants').delete().eq('id', tenantIdCriado);
      } catch {}
    }
    process.exitCode = 1;
  } finally {
    rl.close();
  }
}

main();