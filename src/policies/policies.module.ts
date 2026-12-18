import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SupabaseAuthGuard } from '../auth/supabase-auth/supabase-auth.guard.js';
import { CustomerEntity } from '../database/customer.entity.js';
import { PolicyEntity } from '../database/policy.entity.js';
import { PoliciesController } from './policies.controller.js';
import { PoliciesService } from './policies.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([PolicyEntity, CustomerEntity])],
  controllers: [PoliciesController],
  providers: [PoliciesService, SupabaseAuthGuard],
})
export class PoliciesModule {}
