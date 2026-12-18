import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CustomerEntity } from './customer.entity.js';
import { PolicyEntity } from './policy.entity.js';
import { createPostgresConnectionOptions } from './postgres-connection.js';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const connectionOptions = createPostgresConnectionOptions(
          config.getOrThrow<string>('DATABASE_URL'),
          config.get<string>('DATABASE_CA_CERT_PATH'),
        );
        return {
          type: 'postgres' as const,
          schema: 'renewdesk_api',
          migrationsTableName: 'typeorm_migrations',
          ...connectionOptions,
          entities: [CustomerEntity, PolicyEntity],
          migrations: ['dist/database/migrations/*.js'],
          synchronize: false,
          migrationsRun: false,
          retryAttempts: 3,
          retryDelay: 1000,
          extra: {
            ...connectionOptions.extra,
            max: 10,
            idleTimeoutMillis: 30000,
            connectionTimeoutMillis: 5000,
          },
        };
      },
    }),
  ],
  exports: [TypeOrmModule],
})
export class DatabaseModule {}
