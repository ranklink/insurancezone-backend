import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import type { ExecutionContext } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
// Exercise compiled controllers so tests use the same emitted DTO metadata as production.
import { WorkspaceController } from '../dist/workspace/workspace.controller.js';
import { WorkspaceService } from '../dist/workspace/workspace.service.js';
import type { WorkspaceRepository } from '../dist/workspace/workspace.repository.js';
import { CustomersController } from '../dist/customers/customers.controller.js';
import { CustomersService } from '../dist/customers/customers.service.js';
import { PoliciesController } from '../dist/policies/policies.controller.js';
import { PoliciesService } from '../dist/policies/policies.service.js';
import { SupabaseAuthGuard } from '../dist/auth/supabase-auth/supabase-auth.guard.js';
import type { AuthenticatedRequest } from '../dist/auth/supabase-auth/supabase-auth.guard.js';
import { configureApp } from '../dist/configure-app.js';

const ownerId = '00000000-0000-4000-8000-000000000001';
const policyId = '00000000-0000-4000-8000-000000000002';
const repository = {
  logCall: vi.fn(),
  renewPolicy: vi.fn(),
  importReport: vi.fn(),
  listPolicies: vi.fn(),
  countThisMonth: vi.fn(),
};
const customers = { create: vi.fn(), update: vi.fn() };
const policies = { create: vi.fn(), update: vi.fn() };
let app: NestExpressApplication;

beforeAll(async () => {
  const config = new ConfigService({
    SUPABASE_URL: 'https://auth.example.com',
    FRONTEND_ORIGIN: 'https://app.example.com',
    NODE_ENV: 'production',
  });
  const realGuard = new SupabaseAuthGuard(config);
  const module = await Test.createTestingModule({
    controllers: [WorkspaceController, CustomersController, PoliciesController],
    providers: [
      {
        provide: WorkspaceService,
        useValue: new WorkspaceService(
          repository as unknown as WorkspaceRepository,
        ),
      },
      { provide: CustomersService, useValue: customers },
      { provide: PoliciesService, useValue: policies },
      { provide: ConfigService, useValue: config },
      SupabaseAuthGuard,
    ],
  })
    .overrideGuard(SupabaseAuthGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
        if (req.headers.authorization !== 'Bearer test-user')
          return realGuard.canActivate(context);
        req.user = { sub: ownerId, role: 'authenticated' };
        return true;
      },
    })
    .compile();
  app = module.createNestApplication<NestExpressApplication>({
    bodyParser: false,
  });
  configureApp(app);
  await app.init();
});
afterAll(async () => {
  await app?.close();
});
beforeEach(() => vi.resetAllMocks());

it('rejects unauthenticated access to every workspace operation', async () => {
  const server = request(app.getHttpServer());
  for (const path of [
    '/workspace/policies',
    '/renewals/count-this-month',
    '/customers',
    '/policies',
  ]) {
    await server.get('/api/v1' + path).expect(401);
  }
  await server.post(`/api/v1/policies/${policyId}/calls`).send({}).expect(401);
  await server
    .post(`/api/v1/policies/${policyId}/renewals`)
    .send({})
    .expect(401);
  await server.post('/api/v1/imports/report').send({}).expect(401);
});
it('validates call DTOs and scopes successful writes to the token subject', async () => {
  const body = {
    outcome: 'No Answer',
    response: null,
    next_followup_date: null,
    notes: '',
  };
  repository.logCall.mockResolvedValue(true);
  const server = request(app.getHttpServer());
  await server
    .post(`/api/v1/policies/${policyId}/calls`)
    .set('Authorization', 'Bearer test-user')
    .send({ ...body, owner_id: 'other' })
    .expect(400);
  await server
    .post(`/api/v1/policies/${policyId}/calls`)
    .set('Authorization', 'Bearer test-user')
    .send({ ...body, outcome: 'invalid' })
    .expect(400);
  await server
    .post(`/api/v1/policies/${policyId}/calls`)
    .set('Authorization', 'Bearer test-user')
    .send(body)
    .expect(201, { ok: true });
  expect(repository.logCall).toHaveBeenCalledExactlyOnceWith(
    ownerId,
    policyId,
    body,
  );
});
it('rejects stale renewal submissions and invalid dates/amounts', async () => {
  const body = {
    expected_renewal_date: '2026-12-01',
    new_renewal_date: '2027-12-01',
    new_premium: '1000.00',
  };
  const server = request(app.getHttpServer());
  for (const invalid of [
    { new_premium: 1000 },
    { new_premium: '-1' },
    { new_renewal_date: '2027-02-31' },
    { expected_renewal_date: null },
  ]) {
    await server
      .post(`/api/v1/policies/${policyId}/renewals`)
      .set('Authorization', 'Bearer test-user')
      .send({ ...body, ...invalid })
      .expect(400);
  }
  expect(repository.renewPolicy).not.toHaveBeenCalled();
  repository.renewPolicy.mockResolvedValue('conflict');
  await server
    .post(`/api/v1/policies/${policyId}/renewals`)
    .set('Authorization', 'Bearer test-user')
    .send(body)
    .expect(409);
  repository.renewPolicy.mockResolvedValue('renewed');
  await server
    .post(`/api/v1/policies/${policyId}/renewals`)
    .set('Authorization', 'Bearer test-user')
    .send(body)
    .expect(200, { ok: true });
});
it('accepts complete frontend customer fields and rejects null required names', async () => {
  const body = {
    full_name: 'Example Customer',
    phone: '+91 98765 43210',
    whatsapp: '',
    email: '',
    address: '',
    notes: '',
    vehicle_type: 'Car',
    vehicle_registration: 'KA01AB1234',
    vehicle_make: '',
    vehicle_model: '',
    expiry_date: '',
    ncb_percent: '25',
    od_premium: '100.50',
    tp_premium: '',
    total_premium: '',
    add_on_covers: '',
  };
  customers.create.mockResolvedValue({ id: ownerId });
  await request(app.getHttpServer())
    .post('/api/v1/customers')
    .set('Authorization', 'Bearer test-user')
    .send(body)
    .expect(201);
  expect(customers.create).toHaveBeenCalledWith(
    ownerId,
    expect.objectContaining({
      phone: '+919876543210',
      vehicle_registration: 'KA01AB1234',
    }),
  );
  await request(app.getHttpServer())
    .patch(`/api/v1/customers/${ownerId}`)
    .set('Authorization', 'Bearer test-user')
    .send({ full_name: null })
    .expect(400);
});
it('accepts the policy money contract and validates cursor parameters', async () => {
  const body = {
    customer_id: ownerId,
    policy_number: 'P1',
    insurer_name: 'Insurer',
    policy_type: 'Motor',
    premium_amount: '1000.50',
    start_date: '2026-01-01',
    renewal_date: '2027-01-01',
    status: 'Active',
  };
  policies.create.mockResolvedValue({ id: policyId });
  await request(app.getHttpServer())
    .post('/api/v1/policies')
    .set('Authorization', 'Bearer test-user')
    .send(body)
    .expect(201);
  expect(policies.create).toHaveBeenCalledWith(
    ownerId,
    expect.objectContaining({ premium_amount: '1000.50' }),
  );
  await request(app.getHttpServer())
    .get('/api/v1/workspace/policies?cursor=invalid')
    .set('Authorization', 'Bearer test-user')
    .expect(400);
});
it('returns CORS headers only for the configured frontend and disables HTTP caching', async () => {
  repository.countThisMonth.mockResolvedValue(3);
  const response = await request(app.getHttpServer())
    .get('/api/v1/renewals/count-this-month')
    .set('Authorization', 'Bearer test-user')
    .set('Origin', 'https://app.example.com')
    .expect(200);
  expect(response.headers['access-control-allow-origin']).toBe(
    'https://app.example.com',
  );
  expect(response.headers['cache-control']).toBe('no-store');
});
