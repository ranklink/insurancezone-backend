import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { CustomersModule } from './customers/customers.module.js';
import { DatabaseModule } from './database/database.module.js';
import { HealthModule } from './health/health.module.js';
import { PoliciesModule } from './policies/policies.module.js';
import { WorkspaceModule } from './workspace/workspace.module.js';

function validateEnvironment(environment: Record<string, unknown>) {
  const port = Number(environment.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error('PORT must be valid.');
  for (const name of ['SUPABASE_URL', 'FRONTEND_ORIGIN']) {
    const value = environment[name];
    if (typeof value !== 'string') throw new Error(name + ' is required.');
    try {
      const url = new URL(value);
      if (
        !['http:', 'https:'].includes(url.protocol) ||
        url.username ||
        url.password ||
        url.pathname !== '/' ||
        url.search ||
        url.hash
      )
        throw new Error('Invalid origin');
      if (environment.NODE_ENV === 'production' && url.protocol !== 'https:')
        throw new Error('HTTPS required');
    } catch {
      throw new Error(
        name + ' must be an HTTP(S) origin (HTTPS in production).',
      );
    }
  }
  const databaseUrl = environment.DATABASE_URL;
  if (
    typeof databaseUrl !== 'string' ||
    !/^postgres(ql)?:\/\//.test(databaseUrl)
  ) {
    throw new Error('DATABASE_URL must be a PostgreSQL connection URL.');
  }
  const jwtSecret = environment.SUPABASE_JWT_SECRET;
  if (
    jwtSecret !== undefined &&
    (typeof jwtSecret !== 'string' || jwtSecret.length < 32)
  ) {
    throw new Error('SUPABASE_JWT_SECRET must be at least 32 characters.');
  }
  return { ...environment, PORT: port };
}

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnvironment }),
    HealthModule,
    AuthModule,
    DatabaseModule,
    CustomersModule,
    PoliciesModule,
    WorkspaceModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
