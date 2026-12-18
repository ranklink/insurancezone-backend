import { NotFoundException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { PoliciesService } from './policies.service.js';
import type { PolicyEntity } from '../database/policy.entity.js';
import type { CustomerEntity } from '../database/customer.entity.js';

describe('PoliciesService', () => {
  it('refuses to attach a policy to another user’s customer', async () => {
    const policies = {
      create: vi.fn(),
      save: vi.fn(),
    } as unknown as Repository<PolicyEntity>;
    const customers = {
      findOneBy: vi.fn().mockResolvedValue(null),
    } as unknown as Repository<CustomerEntity>;
    const service = new PoliciesService(policies, customers);

    await expect(
      service.create('user-a', {
        customer_id: '00000000-0000-4000-8000-000000000001',
        policy_number: 'ABC-1',
        insurer_name: 'Insurer',
        policy_type: 'Motor',
        premium_amount: '1200.00',
        start_date: '2026-01-01',
        renewal_date: '2027-01-01',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(vi.mocked(customers.findOneBy)).toHaveBeenCalledWith({
      id: '00000000-0000-4000-8000-000000000001',
      ownerId: 'user-a',
    });
    expect(vi.mocked(policies.save)).not.toHaveBeenCalled();
  });
});
