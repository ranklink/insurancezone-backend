import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { CustomerEntity } from '../dist/database/customer.entity.js';
import { PolicyEntity } from '../dist/database/policy.entity.js';
import { InitialRenewdeskSchema1740000000000 } from '../dist/database/migrations/1740000000000-InitialRenewdeskSchema.js';
import { CompleteWorkspace1797500000000 } from '../dist/database/migrations/1797500000000-CompleteWorkspace.js';
import { CustomersService } from '../dist/customers/customers.service.js';
import { PoliciesService } from '../dist/policies/policies.service.js';
import { WorkspaceRepository } from '../dist/workspace/workspace.repository.js';
import { WorkspaceService } from '../dist/workspace/workspace.service.js';
import { reportKeys } from '../dist/workspace/report.schema.js';

const url = process.env.RENEWDESK_TEST_DATABASE_URL;
if (!url)
  throw new Error(
    'Set RENEWDESK_TEST_DATABASE_URL to a dedicated test PostgreSQL database.',
  );
const schema = 'renewdesk_test_' + randomUUID().replaceAll('-', '');
if (!/^renewdesk_test_[a-f0-9]{32}$/.test(schema))
  throw new Error('Unsafe cleanup schema.');
const database = new DataSource({
  type: 'postgres',
  url,
  schema,
  extra: { options: `-c search_path=${schema},public` },
  entities: [CustomerEntity, PolicyEntity],
  migrations: [
    InitialRenewdeskSchema1740000000000,
    CompleteWorkspace1797500000000,
  ],
  synchronize: false,
});
await database.initialize();
try {
  await database.query(`CREATE SCHEMA "${schema}"`);
  const migrations = await database.runMigrations();
  assert.equal(migrations.length, 2);
  const owner = randomUUID();
  const otherOwner = randomUUID();
  const customers = new CustomersService(
    database.getRepository(CustomerEntity),
  );
  const policies = new PoliciesService(
    database.getRepository(PolicyEntity),
    database.getRepository(CustomerEntity),
  );
  const repository = new WorkspaceRepository(database);
  const workspace = new WorkspaceService(repository);
  const row = {
    ...Object.fromEntries(reportKeys.map((key) => [key, ''])),
    policy_number: 'ABC-1',
    full_name: 'Example Customer',
    policy_type: 'Motor',
    policy_status: 'I',
    sum_assured: '200000',
    premium_amount: '1000.50',
    net_premium: '900',
    policy_issued_date: '01-JUL-26',
    start_date: '01-JUL-26',
    renewal_date: '30-JUN-27',
    vehicle_make: 'Example make',
    regn_no: 'KA01AB1234',
  };
  assert.deepEqual(
    await workspace.importReport(owner, {
      insurer: 'Insurer',
      rows: [row, row],
    }),
    { imported: 2, skipped: [] },
  );
  const queue = await repository.listPolicies(owner, 1);
  assert.equal(queue.items.length, 1);
  assert.ok(queue.nextCursor);
  const second = await repository.listPolicies(owner, 1, queue.nextCursor);
  assert.equal(second.items.length, 1);
  assert.equal(second.nextCursor, null);
  assert.equal(
    (await repository.listPolicies(otherOwner, 100)).items.length,
    0,
  );
  const policy = queue.items[0];
  assert.equal(policy.premium_amount, '1000.50');
  assert.equal(policy.renewal_date, '2027-06-30');
  const customer = await customers.get(owner, policy.customer_id);
  assert.equal(customer.vehicle_registration, 'KA01AB1234');
  await assert.rejects(
    customers.get(otherOwner, customer.id),
    /Customer not found/,
  );
  await assert.rejects(
    policies.create(otherOwner, {
      customer_id: customer.id,
      policy_number: 'OTHER',
      insurer_name: 'Insurer',
      policy_type: 'Motor',
      premium_amount: '100',
      start_date: '2026-01-01',
      renewal_date: '2027-01-01',
    }),
    /Customer not found/,
  );
  await Promise.all([
    customers.update(owner, customer.id, { vehicle_model: 'Updated model' }),
    customers.update(owner, customer.id, { vehicle_make: 'Updated make' }),
  ]);
  const changed = await customers.get(owner, customer.id);
  assert.equal(changed.vehicle_make, 'Updated make');
  assert.equal(changed.vehicle_model, 'Updated model');
  await workspace.logCall(owner, policy.id, {
    outcome: 'Connected',
    response: 'Will Renew',
    next_followup_date: '2027-06-01',
    notes: '',
  });
  assert.equal(
    (await repository.listPolicies(owner, 100)).items.find(
      (item) => item.id === policy.id,
    ).next_followup_date,
    '2027-06-01',
  );
  const renewal = {
    expected_renewal_date: '2027-06-30',
    new_renewal_date: '2028-06-30',
    new_premium: '1200.50',
  };
  const results = await Promise.all([
    repository.renewPolicy(owner, policy.id, renewal),
    repository.renewPolicy(owner, policy.id, renewal),
  ]);
  assert.deepEqual(results.sort(), ['conflict', 'renewed']);
  assert.equal(await repository.countThisMonth(owner), 1);
  assert.equal(await repository.countThisMonth(otherOwner), 0);
  const renewed = (await repository.listPolicies(owner, 100)).items.find(
    (item) => item.id === policy.id,
  );
  assert.equal(renewed.next_followup_date, null);
  assert.equal(renewed.last_call.outcome, 'Connected');
  assert.equal(renewed.start_date, '2027-06-30');
  assert.equal(renewed.renewal_date, '2028-06-30');
  const terms = await database.query(
    'SELECT * FROM policy_terms WHERE policy_id = $1',
    [policy.id],
  );
  assert.equal(terms.length, 1);
  assert.equal(terms[0].premium_amount, '1000.50');
  const before = await database.getRepository(CustomerEntity).count();
  await assert.rejects(
    repository.importReport(owner, {
      insurer: 'Insurer',
      rows: [row, { ...row, net_premium: 'invalid' }],
    }),
  );
  assert.equal(await database.getRepository(CustomerEntity).count(), before);
  assert.equal(await database.getRepository(PolicyEntity).count(), 2);
  assert.equal(
    await repository.logCall(otherOwner, policy.id, {
      outcome: 'Busy',
      response: null,
      next_followup_date: null,
      notes: '',
    }),
    false,
  );
  console.log(
    'PostgreSQL integration passed: migrations, pagination, repeated imports, ownership, concurrent details, calls, concurrent renewal, history, follow-up reset, monthly counts, atomic rollback.',
  );
} finally {
  await database.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
  await database.destroy();
}
