import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { WorkspaceRepository } from './workspace.repository.js';
import { importSchema } from './report.schema.js';
import type { LogCallDto, RenewPolicyDto } from './dto/workspace.dto.js';

@Injectable()
export class WorkspaceService {
  constructor(private readonly repository: WorkspaceRepository) {}

  listPolicies(ownerId: string, limit: number, cursor?: string) {
    return this.repository.listPolicies(ownerId, limit, cursor);
  }
  countThisMonth(ownerId: string) {
    return this.repository.countThisMonth(ownerId);
  }

  async logCall(ownerId: string, policyId: string, input: LogCallDto) {
    if (!(await this.repository.logCall(ownerId, policyId, input)))
      throw new NotFoundException('Policy not found.');
    return { ok: true };
  }

  async renewPolicy(ownerId: string, policyId: string, input: RenewPolicyDto) {
    if (Number(input.new_premium) <= 0)
      throw new BadRequestException('Premium must be positive.');
    const result = await this.repository.renewPolicy(ownerId, policyId, input);
    if (result === 'missing') throw new NotFoundException('Policy not found.');
    if (result === 'conflict')
      throw new ConflictException(
        'Policy was changed. Refresh before renewing again.',
      );
    if (result === 'invalid-date')
      throw new BadRequestException(
        'The new renewal date must be after the current one.',
      );
    return { ok: true };
  }

  importReport(ownerId: string, input: unknown) {
    const result = importSchema.safeParse(input);
    if (!result.success)
      throw new BadRequestException(
        'Invalid report. Review the report fields, dates and amounts.',
      );
    return this.repository.importReport(ownerId, result.data);
  }
}
