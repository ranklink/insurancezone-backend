# RenewDesk API

Independent NestJS 12 / TypeORM PostgreSQL API for the frontend at `C:/Users/kiran/Downloads/insurancezone`. Supabase provides sign-in; the API verifies bearer JWT issuer, audience and signature. Every customer, policy, call and renewal operation is scoped to the verified JWT subject. Browser-supplied owner IDs are never accepted.

## Setup

Use Node 22.22.3+ (22.x), or Node 24.15.0+ (24.x).

```powershell
npm ci
Copy-Item .env.example .env # First setup only
# Fill in the real connection values; use a dedicated PostgreSQL database.
npm run db:migrate
npm run start:dev
```

Do not overwrite an existing configured `.env`. Example:

```dotenv
NODE_ENV=development
PORT=3000
FRONTEND_ORIGIN=http://localhost:8081
SUPABASE_URL=https://your-project.supabase.co
DATABASE_URL=postgresql://user:password@database-host:5432/renewdesk?sslmode=verify-full
# Only for legacy Supabase projects using HS256 signing:
# SUPABASE_JWT_SECRET=...
# Optional custom CA; TLS verification remains enabled:
# DATABASE_CA_CERT_PATH=./certs/database-ca.crt
```

Secrets belong only in local ignored files or the deployment secret manager. Configure the frontend's `VITE_NEST_API_URL=http://localhost:3000` and its public Supabase URL/key from the same project. Development Swagger is at `/docs`; versioned API routes are under `/api/v1`. Swagger is disabled in production. Invalid/missing configuration fails startup. Set `NODE_ENV=production` and HTTPS origins on deployment.

## Design and routes

`src/customers` and `src/policies` own CRUD. `src/workspace` contains controller, service, repository, DTOs and report validation for queue reads, call logs, term renewals and imports. `src/auth` owns JWT verification; `src/database` owns entities and migrations; `src/configure-app.ts` configures shared HTTP security, validation, CORS and body limits for production and tests.

| Method             | Route (under /api/v1)                       |
| ------------------ | ------------------------------------------- |
| GET                | /health (public liveness)                   |
| GET                | /auth/me, /auth/agents                      |
| GET, POST          | /customers, /policies                       |
| GET, PATCH, DELETE | /customers/:id, /policies/:id               |
| GET                | /workspace/policies?cursor=<uuid>&limit=100 |
| POST               | /policies/:id/calls                         |
| POST               | /policies/:id/renewals                      |
| GET                | /renewals/count-this-month                  |
| POST               | /imports/report                             |

Every route except health requires a verified access token. The API preserves the supplied backend's per-account ownership model. No cross-account administrator or shared-agency access is exposed. `/auth/agents` returns only the current account. Creating an agency model requires a separate authorization/schema change.

## Schema and consistency

- `customers`: UUID, owner ID, contacts, vehicle/detail JSON, created/updated timestamps.
- `policies`: UUID, owner/customer IDs, policy number, insurer, product, decimal money, dates/status, source report JSON, created/updated timestamps. Composite foreign key prevents cross-owner customer links.
- `call_logs`: UUID, owner/policy IDs, validated outcome/response, optional follow-up date, notes and timestamp; indexed for latest-call reads.
- `policy_terms`: UUID, owner/policy IDs, previous start/renewal dates, previous premium and renewal timestamp; indexed for policy history and monthly counts.

Database schema synchronization and startup migrations are disabled. Run versioned migrations once as a release step. The versioned migrations create the API tables in the isolated `renewdesk_api` schema and change the policy-number unique index to a regular index to support repeated report versions. Its rollback refuses to restore uniqueness when duplicates exist; resolve that data explicitly before rollback. Do not modify existing applied migrations.

Renewals lock the owner-scoped policy, check `expected_renewal_date`, insert the previous term, then update the policy in a single transaction. Stale submissions return 409. Calls lock the same policy so call/renewal ordering is consistent. Queue reads use indexed lateral joins and suppress follow-ups from calls before renewal. Month counts use Asia/Kolkata boundaries. Imports validate all report rows before bulk inserts in a single transaction; invalid requests cannot leave orphan customers.

The API uses the isolated `renewdesk_api` PostgreSQL schema and stores migration history in `renewdesk_api.typeorm_migrations`. Existing Supabase `public` tables remain untouched. The new API starts with an empty workspace. Existing records need an explicit account ownership mapping before importing them.

## Checks

```powershell
npm test
npm run test:e2e
npm run build
npm run start:prod
```

HTTP tests build first to use production decorator metadata. They exercise guards, request validation, response codes, ownership propagation, CORS and cache headers using mocked persistence. Unit tests cover transactional sequencing, stale renewals, invalid reports and ownership failures. The PostgreSQL integration suite creates a random, isolated schema, applies both migrations, tests real SQL behavior and concurrent writes, and drops only that generated schema in a finally block. It was run successfully on an isolated local PostgreSQL 18 instance. To repeat it against a dedicated test database:

```powershell
$env:RENEWDESK_TEST_DATABASE_URL = "postgresql://user:password@localhost:5432/test_db"
npm run test:postgres
```

Verify real signed-in browser flows against staging before release; the tests do not use production credentials.

## Deployment

Install with `npm ci`, build, inject secrets, run migrations once with a migration role, then run `node dist/main.js`. The migration command supports either platform environment variables or a local `.env`. Give the runtime role only required data privileges. Use verified database TLS and an HTTPS ingress with rate limiting and an 8 MB body limit. Allow only the exact frontend origin through `FRONTEND_ORIGIN`. Avoid caching authenticated responses. The API closes connections on shutdown and configures keep-alive timeouts for load balancers.

`GET /api/v1/health` reports process liveness. Monitor database connectivity, latency, pool usage and failed writes externally. Optional NestJS Observe setup: run `npx @nestjs/observe link` locally to authorize telemetry, then configure production keys through the platform secret manager. A useful production rule is that each successful renewal writes exactly one prior term.

`.archive/frontend-backend-before-separation.zip` is a local recovery archive containing the retired frontend data source and nested backend Git history. It is ignored and must not be included in deployment artifacts.

Validation and CORS follow the official [Nest validation](https://docs.nestjs.com/techniques/validation) and [CORS](https://docs.nestjs.com/security/cors) configuration APIs.
