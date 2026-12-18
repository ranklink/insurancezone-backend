import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { MoreThan, Repository } from 'typeorm';
import { CustomerEntity } from '../database/customer.entity.js';
import { PolicyEntity } from '../database/policy.entity.js';
import { CreatePolicyDto } from './dto/create-policy.dto.js';
import { UpdatePolicyDto } from './dto/update-policy.dto.js';

@Injectable()
export class PoliciesService {
  constructor(
    @InjectRepository(PolicyEntity)
    private readonly policies: Repository<PolicyEntity>,
    @InjectRepository(CustomerEntity)
    private readonly customers: Repository<CustomerEntity>,
  ) {}

  async list(ownerId: string, limit: number, cursor?: string) {
    const rows = await this.policies.find({
      where: cursor ? { ownerId, id: MoreThan(cursor) } : { ownerId },
      order: { id: 'ASC' },
      take: limit + 1,
    });
    const hasMore = rows.length > limit;
    const items = rows.slice(0, limit);
    return {
      items: items.map((policy) => this.toPublic(policy)),
      nextCursor: hasMore ? (items.at(-1)?.id ?? null) : null,
    };
  }

  async get(ownerId: string, id: string) {
    const policy = await this.policies.findOneBy({ id, ownerId });
    if (!policy) throw new NotFoundException('Policy not found.');
    return this.toPublic(policy);
  }

  async create(ownerId: string, dto: CreatePolicyDto) {
    if (dto.renewal_date < dto.start_date)
      throw new BadRequestException('Renewal date cannot precede start date.');
    const customer = await this.customers.findOneBy({
      id: dto.customer_id,
      ownerId,
    });
    if (!customer) throw new NotFoundException('Customer not found.');
    const policy = this.policies.create({
      id: randomUUID(),
      ownerId,
      customerId: customer.id,
      policyNumber: dto.policy_number.trim().toUpperCase(),
      insurerName: dto.insurer_name.trim(),
      policyType: dto.policy_type.trim(),
      sumAssured: dto.sum_assured ?? null,
      premiumAmount: dto.premium_amount,
      netPremium: dto.net_premium ?? null,
      startDate: dto.start_date,
      renewalDate: dto.renewal_date,
      status: dto.status ?? 'Active',
      sourceDetails: {},
    });
    return this.toPublic(await this.policies.save(policy));
  }

  async update(ownerId: string, id: string, dto: UpdatePolicyDto) {
    const patch: Partial<
      Pick<
        PolicyEntity,
        | 'customerId'
        | 'policyNumber'
        | 'insurerName'
        | 'policyType'
        | 'sumAssured'
        | 'premiumAmount'
        | 'netPremium'
        | 'startDate'
        | 'renewalDate'
        | 'status'
      >
    > = {};
    if (dto.customer_id !== undefined) {
      const customer = await this.customers.findOneBy({
        id: dto.customer_id,
        ownerId,
      });
      if (!customer) throw new NotFoundException('Customer not found.');
      patch.customerId = customer.id;
    }
    const current = await this.policies.findOneBy({ id, ownerId });
    if (!current) throw new NotFoundException('Policy not found.');
    if (
      (dto.renewal_date ?? current.renewalDate) <
      (dto.start_date ?? current.startDate)
    )
      throw new BadRequestException('Renewal date cannot precede start date.');
    if (dto.policy_number !== undefined)
      patch.policyNumber = dto.policy_number.trim().toUpperCase();
    if (dto.insurer_name !== undefined)
      patch.insurerName = dto.insurer_name.trim();
    if (dto.policy_type !== undefined)
      patch.policyType = dto.policy_type.trim();
    if (dto.sum_assured !== undefined) patch.sumAssured = dto.sum_assured;
    if (dto.premium_amount !== undefined)
      patch.premiumAmount = dto.premium_amount;
    if (dto.net_premium !== undefined) patch.netPremium = dto.net_premium;
    if (dto.start_date !== undefined) patch.startDate = dto.start_date;
    if (dto.renewal_date !== undefined) patch.renewalDate = dto.renewal_date;
    if (dto.status !== undefined) patch.status = dto.status;

    if (Object.keys(patch).length === 0)
      throw new BadRequestException('Provide at least one field to update.');
    const result = await this.policies.update({ id, ownerId }, patch);
    if (!result.affected) throw new NotFoundException('Policy not found.');
    return this.get(ownerId, id);
  }

  async remove(ownerId: string, id: string) {
    const result = await this.policies.delete({ id, ownerId });
    if (!result.affected) throw new NotFoundException('Policy not found.');
    return { deleted: true };
  }

  private toPublic(policy: PolicyEntity) {
    return {
      id: policy.id,
      customer_id: policy.customerId,
      policy_number: policy.policyNumber,
      insurer_name: policy.insurerName,
      policy_type: policy.policyType,
      sum_assured: policy.sumAssured,
      premium_amount: policy.premiumAmount,
      net_premium: policy.netPremium,
      start_date: policy.startDate,
      renewal_date: policy.renewalDate,
      status: policy.status,
      source_details: policy.sourceDetails,
      created_at: policy.createdAt,
      updated_at: policy.updatedAt,
    };
  }
}
