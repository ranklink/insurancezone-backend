import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { WorkspaceService } from './workspace.service.js';
import type { WorkspaceRepository } from './workspace.repository.js';
import { reportKeys } from './report.schema.js';

describe('WorkspaceService', () => {
  const repository = {
    renewPolicy: vi.fn(),
    logCall: vi.fn(),
    importReport: vi.fn(),
  };
  const service = new WorkspaceService(
    repository as unknown as WorkspaceRepository,
  );
  beforeEach(() => vi.resetAllMocks());
  const renewal = {
    expected_renewal_date: '2026-12-01',
    new_renewal_date: '2027-12-01',
    new_premium: '1000.50',
  };

  it.each([
    ['missing', NotFoundException],
    ['conflict', ConflictException],
    ['invalid-date', BadRequestException],
  ] as const)(
    'maps renewal %s into a safe HTTP error',
    async (result, error) => {
      repository.renewPolicy.mockResolvedValue(result);
      await expect(
        service.renewPolicy('owner-a', 'policy-a', renewal),
      ).rejects.toBeInstanceOf(error);
      expect(repository.renewPolicy).toHaveBeenCalledWith(
        'owner-a',
        'policy-a',
        renewal,
      );
    },
  );
  it('rejects zero premiums before writing', async () => {
    await expect(
      service.renewPolicy('a', 'p', { ...renewal, new_premium: '0' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.renewPolicy).not.toHaveBeenCalled();
  });
  it('cannot log a call for an inaccessible policy', async () => {
    repository.logCall.mockResolvedValue(false);
    await expect(
      service.logCall('a', 'p', {
        outcome: 'No Answer',
        response: null,
        next_followup_date: null,
        notes: '',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
  it('validates all report fields and retains repeated policy terms', async () => {
    const row = {
      ...Object.fromEntries(reportKeys.map((key) => [key, ''])),
      policy_number: 'ABC',
      full_name: 'Example Customer',
      policy_type: 'Motor',
      policy_status: 'I',
      sum_assured: '200000',
      premium_amount: '1000',
      net_premium: '900',
      policy_issued_date: '01-JUL-26',
      start_date: '01-JUL-26',
      renewal_date: '30-JUN-27',
    };
    repository.importReport.mockResolvedValue({ imported: 2, skipped: [] });
    await expect(
      service.importReport('a', { insurer: 'Insurer', rows: [row, row] }),
    ).resolves.toEqual({ imported: 2, skipped: [] });
    expect(() =>
      service.importReport('a', {
        insurer: 'Insurer',
        rows: [{ ...row, renewal_date: '31-FEB-27' }],
      }),
    ).toThrow(BadRequestException);
    expect(() =>
      service.importReport('a', {
        insurer: 'Insurer',
        rows: [row],
        ownerId: 'b',
      }),
    ).toThrow(BadRequestException);
    expect(repository.importReport).toHaveBeenCalledOnce();
  });
});
