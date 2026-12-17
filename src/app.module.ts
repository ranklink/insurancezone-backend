import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { z } from 'zod';
import { AuthModule } from './auth/auth.module';
import { HealthModule } from './health/health.module';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  FRONTEND_ORIGIN: z.url(),
  SUPABASE_URL: z.url(),
  SUPABASE_JWT_SECRET: z.string().optional(),
});

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: (environment: Record<string, unknown>) => envSchema.parse(environment) }),
    AuthModule,
    HealthModule,
  ],
})
export class AppModule {}
