# Clinifotos — Arquitetura

Prontuário visual para clínicas estéticas: pacientes, sessões, fotos clínicas padronizadas,
comparação antes/depois e conformidade LGPD.

## Decisões principais

| Tema            | Decisão                                                      | Por quê                                                                                     |
| --------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| Linguagem       | TypeScript ponta a ponta                                     | Tipos compartilhados entre API, web e (futuro) mobile                                       |
| Monorepo        | npm workspaces                                               | Sem ferramentas extras; `apps/*` + `packages/*`                                             |
| API             | Node 22 + Fastify 5                                          | Rápido, plugins maduros (jwt, multipart, rate-limit, helmet)                                |
| Banco           | PostgreSQL 16 + Prisma 6                                     | Relacional, multi-tenant por `clinicId`, migrations versionadas                             |
| Validação       | Zod em `@clinifotos/shared`                                  | O mesmo schema valida o formulário no front e o payload na API                              |
| Web             | React 19 + Vite + Tailwind 4 + TanStack Query + React Router | SPA rápida, cache de servidor, design system próprio                                        |
| Mobile (fase 2) | Expo / React Native                                          | Reaproveita `@clinifotos/shared` e o cliente HTTP                                           |
| Arquivos        | Interface `StorageDriver` (local em dev, S3/R2 em produção)  | Sem Docker: em dev grava em disco, URLs assinadas com HMAC                                  |
| Infra           | Sem Docker                                                   | Postgres local (Homebrew) em dev; em produção, Postgres gerenciado (Neon/Supabase/RDS) + S3 |

## Estrutura

```
clinic-photos/
├── apps/
│   ├── api/                  # Fastify + Prisma
│   │   ├── prisma/           # schema.prisma, migrations, seed
│   │   └── src/
│   │       ├── core/         # config, db, erros, auth guard, storage, mailer, audit
│   │       ├── modules/      # um diretório por domínio
│   │       │   ├── auth/         (cadastro, login, refresh, logout, reset de senha)
│   │       │   ├── clinics/      (perfil da clínica, logo, plano e consumo)
│   │       │   ├── patients/     (CRUD + busca + retornos próximos)
│   │       │   ├── sessions/     (histórico de sessões/procedimentos)
│   │       │   ├── photos/       (upload, miniatura, URL assinada, ghost photo)
│   │       │   ├── consents/     (termo LGPD por paciente)
│   │       │   └── categories/   (categorias de procedimentos)
│   │       ├── app.ts        # monta o servidor (testável)
│   │       └── server.ts     # entrypoint
│   └── web/                  # React SPA
│       └── src/
│           ├── app/          # providers, rotas, layout
│           ├── components/   # design system (ui/) e componentes de layout
│           ├── features/     # auth, patients, sessions, photos, compare, settings
│           └── lib/          # cliente HTTP com refresh automático, utilitários
├── packages/
│   └── shared/               # schemas Zod, enums e tipos DTO
└── docs/
```

Cada módulo da API segue `*.routes.ts` (HTTP, validação) → `*.service.ts` (regra de negócio, Prisma).
Rotas nunca acessam o Prisma direto; services nunca conhecem request/reply.

## Multi-tenant e segurança

- Toda entidade clínica carrega `clinicId`; o guard injeta `request.auth = { userId, clinicId, role }` a partir do JWT
  e todos os services filtram por ele. Não existe rota que aceite `clinicId` do cliente.
- Access token JWT curto (15 min) no header `Authorization`; refresh token opaco (30 dias) em cookie `httpOnly`,
  guardado como hash SHA-256 e **rotacionado** a cada uso (reuso de token revogado derruba todas as sessões).
- Senhas com Argon2id. Rate limit no login/cadastro/reset. Helmet + CORS restrito à origem do web.
- Fotos nunca são públicas: a API devolve URLs assinadas (HMAC + expiração). Em produção, presigned URLs do S3.
- LGPD: consentimento obrigatório antes da primeira foto do paciente, `AuditLog` para ações sensíveis,
  soft delete (`deletedAt`) em pacientes/fotos, EXIF removido no processamento.

## Modelo de dados (resumo)

```
Plan 1─* Clinic 1─* Membership *─1 User
Clinic 1─* Patient 1─* TreatmentSession 1─* Photo
Patient 1─* Consent        Clinic 1─* Category
Patient 1─* Comparison (beforePhoto, afterPhoto, layout, borda)
User 1─* RefreshToken / PasswordResetToken      Clinic 1─* AuditLog
```

O schema completo está em `apps/api/prisma/schema.prisma`.

## Roadmap

1. **MVP web (este repositório)**: auth, onboarding, clínica/logo, pacientes, sessões, upload de fotos com
   ângulo padronizado, consentimento LGPD, comparação antes/depois (slider e lado a lado) com exportação PNG
   com logo, plano e consumo de armazenamento.
2. Câmera na web (getUserMedia) com guia de enquadramento e ghost photo.
3. App mobile Expo: câmera com guias, ghost photo (`GET /patients/:id/ghost-photo`), giroscópio, biometria/PIN.
4. Smart zoom (detecção facial) e análise facial com MediaPipe FaceMesh (plano Pro).
5. Agenda e lembretes de retorno, painel de estatísticas, cobrança (Stripe/Asaas).
