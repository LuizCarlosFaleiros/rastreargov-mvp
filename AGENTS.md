<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

---

# Regras Obrigatórias do Projeto — RastrearGov (Arquitetura e Segurança)

1. **Stack Fixa:** Next.js (App Router), TypeScript estrito (`strict: true`), Tailwind CSS, Supabase (PostgreSQL + Auth + RLS) e Zod. Não adicionar bibliotecas pesadas sem justificativa.
2. **Segregação de Chaves (Crítico):**
   - `SUPABASE_SERVICE_ROLE_KEY` e `GEMINI_API_KEY` só podem ser lidas em `workers/` ou rotas de servidor estritamente protegidas.
   - Jamais prefixar chaves privadas com `NEXT_PUBLIC_`.
3. **Isolamento Multi-Tenant (Anti-IDOR):**
   - Nunca aceitar `tenant_id` vindo do body, query string ou params do cliente.
   - O `tenant_id` sempre deriva da sessão autenticada no Supabase (`auth.uid()` + RLS).
4. **Validação Obrigatória com Zod:**
   - Toda entrada de usuário (Server Actions/API), payload da API do PNCP e retorno JSON da IA devem passar por `schema.safeParse()` antes de tocar o banco.
5. **Segurança em Workers e IA:**
   - Download de PDFs deve validar HTTPS, bloquear IPs privados/loopback (anti-SSRF), limitar tamanho a 15MB, timeout de 15s e validar magic bytes `%PDF-`.
   - Texto de editais deve ir encapsulado em tags delimitadoras (`<edital_nao_confiavel>...</edital_nao_confiavel>`) com temperatura `0.0` e zero tool-calling.
6. **Separação Stitch -> Domínio:**
   - Manter componentes importados do Google Stitch em `src/components/stitch/` sem lógica de banco; injetar dados via props a partir de Server Components.
7. **Padrão Adapter no WhatsApp:**
   - Sempre consumir a interface `WhatsAppProvider`, selecionada via `WHATSAPP_PROVIDER` (`evolution` | `meta_cloud`). Nunca acoplar o código de negócio diretamente a um provedor.
8. **Verificação Antes de Concluir:**
   - Após cada alteração, validar tipos com `npx tsc --noEmit` e garantir que não há dados mockados esquecidos em rotas de produção.