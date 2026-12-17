# RenewDesk API

Standalone NestJS REST API. See `SETUP_PLAN.md` for the staged architecture and database model.

## Start

```powershell
cd backend
npm install
Copy-Item .env.example .env
npm run start:dev
```

The API listens on port 3001. `GET /api/v1/health` is public. `GET /api/v1/auth/me` requires `Authorization: Bearer <Supabase access token>`.

Configure Supabase Auth issuer and frontend origin in `.env`. Never put a service-role key in frontend code. Phase 1 verifies Supabase JWTs. Database routes arrive in the following phases after Lovable-managed schema coordination.
