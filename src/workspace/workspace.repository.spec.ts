import type { DataSource } from 'typeorm';
import { WorkspaceRepository } from './workspace.repository.js';

describe('WorkspaceRepository transactions', () => {
  const query = vi.fn();
  const transaction = vi.fn(
    async (work: (manager: { query: typeof query }) => Promise<unknown>) =>
      work({ query }),
  );
  const repository = new WorkspaceRepository({
    transaction,
  } as unknown as DataSource);
  const input = {
    expected_renewal_date: '2026-12-01',
    new_renewal_date: '2027-12-01',
    new_premium: '1200',
  };
  beforeEach(() => query.mockReset());
  it('locks the owned policy, records the old term, then updates it in one transaction', async () => {
    query.mockResolvedValueOnce([
      {
        id: 'p',
        start_date: '2025-12-01',
        renewal_date: '2026-12-01',
        premium_amount: '1000',
      },
    ]);
    await expect(repository.renewPolicy('owner', 'p', input)).resolves.toBe(
      'renewed',
    );
    expect(query.mock.calls[0][0]).toContain('owner_id = $2 FOR UPDATE');
    expect(query.mock.calls[1][0]).toContain('INSERT INTO policy_terms');
    expect(query.mock.calls[1][1]).toEqual([
      expect.any(String),
      'owner',
      'p',
      '2025-12-01',
      '2026-12-01',
      '1000',
    ]);
    expect(query.mock.calls[2][0]).toContain('UPDATE policies');
    expect(query.mock.calls[2][1]).toEqual([
      'p',
      'owner',
      '2027-12-01',
      '1200',
    ]);
  });
  it('does not append history or update a term already renewed by another request', async () => {
    query.mockResolvedValueOnce([{ renewal_date: '2027-12-01' }]);
    await expect(repository.renewPolicy('owner', 'p', input)).resolves.toBe(
      'conflict',
    );
    expect(query).toHaveBeenCalledOnce();
  });
  it('propagates a failed history write so TypeORM rolls back the transaction', async () => {
    query.mockResolvedValueOnce([
      {
        start_date: '2025-12-01',
        renewal_date: '2026-12-01',
        premium_amount: '1000',
      },
    ]);
    query.mockRejectedValueOnce(new Error('database unavailable'));
    await expect(repository.renewPolicy('owner', 'p', input)).rejects.toThrow(
      'database unavailable',
    );
    expect(query).toHaveBeenCalledTimes(2);
  });
});
