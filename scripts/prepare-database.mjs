import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { createPostgresConnectionOptions } from '../dist/database/postgres-connection.js';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');
const dataSource = new DataSource({
  type: 'postgres',
  ...createPostgresConnectionOptions(
    process.env.DATABASE_URL,
    process.env.DATABASE_CA_CERT_PATH,
  ),
});
await dataSource.initialize();
try {
  await dataSource.query('CREATE SCHEMA IF NOT EXISTS renewdesk_api');
  console.log(
    'RenewDesk API schema is ready. Existing public tables were not changed.',
  );
} finally {
  await dataSource.destroy();
}
