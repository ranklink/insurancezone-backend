import { NotFoundException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { CustomersService } from './customers.service.js';
import type { CustomerEntity } from '../database/customer.entity.js';

describe('CustomersService', () => {
  it('scopes list queries to the authenticated user and paginates', async () => {
    const repository = {
      find: vi.fn().mockResolvedValue([]),
    } as unknown as Repository<CustomerEntity>;
    const service = new CustomersService(repository);

    await service.list('user-a', 25, '00000000-0000-4000-8000-000000000001');

    const [query] = vi.mocked(repository.find).mock.calls[0] ?? [];
    expect(query?.where).toMatchObject({ ownerId: 'user-a' });
    expect(query?.take).toBe(26);
  });

  it('does not reveal a customer owned by another user', async () => {
    const repository = {
      findOneBy: vi.fn().mockResolvedValue(null),
    } as unknown as Repository<CustomerEntity>;
    const service = new CustomersService(repository);

    await expect(
      service.get('user-a', '00000000-0000-4000-8000-000000000002'),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(vi.mocked(repository.findOneBy)).toHaveBeenCalledWith({
      id: '00000000-0000-4000-8000-000000000002',
      ownerId: 'user-a',
    });
  });
});
