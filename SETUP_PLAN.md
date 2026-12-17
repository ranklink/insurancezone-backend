# RenewDesk standalone backend

## Delivery phases

| Phase | Scope | Estimate |
|---|---|---:|
| 1 | NestJS foundation, environment validation, health endpoint, Supabase JWT authentication | 1–2 hours |
| 2 | PostgreSQL schema, migrations, customers and policies modules | 2–4 hours |
| 3 | Business Report import, deduplication and transaction tests | 2–3 hours |
| 4 | Connect React queries and mutations to the API, retain browser auth | 2–4 hours |
| 5 | Deployment, security review, backups and end-to-end verification | 1–3 hours |

Total initial end-to-end setup estimate: 8–16 focused hours. Supabase schema work must be coordinated with Lovable, which manages this project's database.

## Architecture

React frontend → NestJS REST API → Supabase Auth JWT verification → PostgreSQL.
The API is an independent TypeScript project under `backend/`. Feature modules own routes, DTOs, services and persistence. Shared database access will be isolated in a database module. Authentication verifies Supabase access tokens using the project's JWKS endpoint and never accepts client-supplied user IDs.

## Planned structure

```text
backend/
  src/
    app.module.ts
    main.ts
    auth/                 # bearer token guard and /auth/me
    health/               # liveness and readiness
    database/             # PostgreSQL connection and repositories
    customers/            # DTO, controller, service, repository
    policies/             # DTO, controller, service, repository
    imports/              # report mapping, validation, import service
  test/
  .env.example
  package.json
  README.md
  SETUP_PLAN.md
```

## Planned database entities

- `customers`: UUID, full name, mobile, WhatsApp number, email, address, notes, timestamps.
- `policies`: UUID, customer UUID, unique policy number, insurer, product, sum insured, gross/net premium, issue/inception/expiry dates, status, timestamps.
- `policy_details`: policy UUID and the remaining source-report vehicle, intermediary, receipt, and premium breakdown fields.
- `call_logs`: UUID, policy UUID, customer UUID, outcome, response, follow-up, notes, created timestamp.
- `policy_terms`: UUID, policy UUID, prior dates and premium, renewed timestamp and user.
- `import_batches`: UUID, filename metadata, row counts, result and timestamp. Do not retain uploaded report files by default.

## Planned routes

- `GET /api/v1/health`
- `GET /api/v1/auth/me`
- `GET|POST /api/v1/customers`
- `GET|PATCH /api/v1/customers/:id`
- `GET|POST /api/v1/policies`
- `GET|PATCH /api/v1/policies/:id`
- `POST /api/v1/imports/business-report/preview`
- `POST /api/v1/imports/business-report/commit`
- `GET /api/v1/imports/:id`

## Security and implementation decisions

- Supabase remains the identity provider. NestJS validates JWT signature, issuer, audience and expiry.
- PostgreSQL remains the persistent application database. All tenant and user access rules will be enforced in the API and verified in database policy design before real customer data is connected.
- Validate DTOs globally, bound upload size and row count, rate limit authentication-sensitive endpoints, restrict CORS to the frontend origin, and never log access tokens or imported personal data.
- Use database migrations. Do not enable production schema synchronization.
- Local browser storage stays available until the Phase 4 API integration is completed and verified.
