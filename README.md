# Clinifotos

Prontuário visual para clínicas estéticas: pacientes, sessões, fotos clínicas padronizadas,
comparação antes/depois e conformidade com a LGPD.

Monorepo TypeScript: **API** (Fastify + Prisma + PostgreSQL), **Web** (React + Vite + Tailwind) e um
pacote **shared** com schemas Zod e tipos usados pelos dois lados (e, depois, pelo app mobile).
Sem Docker. Arquitetura e decisões em [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Requisitos

- Node.js 22+ (`.nvmrc`)
- PostgreSQL 16 local (`brew install postgresql@16 && brew services start postgresql@16`)

## Primeira execução

```bash
npm install
createdb clinifotos
cp apps/api/.env.example apps/api/.env   # ajuste DATABASE_URL e gere os segredos com: openssl rand -base64 48
npm run db:migrate
npm run db:seed                          # planos + conta demo (demo@clinifotos.app / demo12345)
npm run dev                              # API :3333 + Web http://localhost:5173 + celular https :5174
```

Acesse http://localhost:5173. Em dev o Vite faz proxy de `/api` → `localhost:3333`, então cookies e URLs
assinadas das fotos ficam na mesma origem.

## Testar no celular (câmera ao vivo)

A câmera ao vivo e o nivelador só funcionam em conexão segura. O `npm run dev` já sobe uma cópia em
HTTPS na porta 5174 para isso. Com o celular na mesma rede Wi-Fi, abra `https://<IP-do-computador>:5174` exibido em "Network" e aceite o aviso de
certificado (é um certificado de desenvolvimento). Para usar como app, escolha "Adicionar à tela inicial".

## Scripts

| Comando              | O que faz                                                |
| -------------------- | -------------------------------------------------------- |
| `npm run dev`        | Sobe tudo: API, web (http :5173) e celular (https :5174) |
| `npm run typecheck`  | Checagem de tipos em todos os workspaces                 |
| `npm run lint`       | ESLint (TS + React Hooks)                                |
| `npm run build`      | Build de produção (shared → api → web)                   |
| `npm run db:migrate` | Cria/aplica migrations (Prisma)                          |
| `npm run db:studio`  | Interface visual do banco                                |

## Estrutura

```
apps/api       Fastify: core/ (config, auth, erros, storage, auditoria) + modules/ por domínio
apps/web       React: app/ (rotas), components/ (design system), features/ (telas por domínio)
packages/shared  Schemas Zod, enums e DTOs
docs/          Arquitetura e roadmap
```

## Produção (sem Docker)

- Banco: Postgres gerenciado (Neon, Supabase, RDS) → `npm run db:deploy -w @clinifotos/api`
- Fotos: `STORAGE_DRIVER=s3` com S3 ou Cloudflare R2 (criptografia em repouso)
- API: `npm run build && npm start -w @clinifotos/api` (Render, Railway, Fly, VPS com PM2)
- Web: build estático `apps/web/dist` (Vercel, Netlify, Cloudflare Pages) com rewrite de `/api` para a API,
  ou `VITE_API_URL` apontando para o domínio da API (ajuste `PUBLIC_API_URL` e `WEB_ORIGIN` na API).
