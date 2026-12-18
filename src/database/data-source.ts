import { DataSource } from 'typeorm';
import { CustomerEntity } from './customer.entity.js';
import { PolicyEntity } from './policy.entity.js';
import { createPostgresConnectionOptions } from './postgres-connection.js';
import { InitialRenewdeskSchema1740000000000 } from './migrations/1740000000000-InitialRenewdeskSchema.js';
import { CompleteWorkspace1797500000000 } from './migrations/1797500000000-CompleteWorkspace.js';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL is required.');

export default new DataSource({
  type: 'postgres',
  schema: 'renewdesk_api',
  migrationsTableName: 'typeorm_migrations',
  ...createPostgresConnectionOptions(
    databaseUrl,
    process.env.DATABASE_CA_CERT_PATH,
  ),
  entities: [CustomerEntity, PolicyEntity],
  migrations: [
    InitialRenewdeskSchema1740000000000,
    CompleteWorkspace1797500000000,
  ],
  synchronize: false,
});
