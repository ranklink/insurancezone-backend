import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { CustomerEntity } from '../database/customer.entity.js';
import { PolicyEntity } from '../database/policy.entity.js';
import type { LogCallDto, RenewPolicyDto } from './dto/workspace.dto.js';
import { customerDetailFields } from '../customers/customers.service.js';
import { policyValues, type ReportImport } from './report.schema.js';

interface LockedPolicy {
  id: string;
  start_date: string;
  renewal_date: string;
  premium_amount: string;
}
export interface PolicyRow {
  id: string;
  customer_id: string;
  policy_number: string;
  insurer_name: string;
  policy_type: string;
  premium_amount: string;
  start_date: string;
  renewal_date: string;
  status: string;
  last_call: Record<string, unknown> | null;
  next_followup_date: string | null;
}

@Injectable()
export class WorkspaceRepository {
  constructor(private readonly database: DataSource) {}

  async listPolicies(ownerId: string, limit: number, cursor?: string) {
    const rows: PolicyRow[] = await this.database.query(
      `
      SELECT p.id, p.customer_id, p.policy_number, p.insurer_name, p.policy_type,
        p.premium_amount, p.start_date::text, p.renewal_date::text, p.status,
        CASE WHEN c.id IS NULL THEN NULL ELSE jsonb_build_object(
          'outcome', c.outcome, 'response', c.response, 'called_at', c.called_at,
          'next_followup_date', c.next_followup_date) END AS last_call,
        CASE WHEN t.renewed_at IS NULL OR c.called_at > t.renewed_at
          THEN c.next_followup_date::text ELSE NULL END AS next_followup_date
      FROM policies p
      LEFT JOIN LATERAL (SELECT id, outcome, response, called_at, next_followup_date
        FROM call_logs WHERE owner_id = p.owner_id AND policy_id = p.id
        ORDER BY called_at DESC, id DESC LIMIT 1) c ON true
      LEFT JOIN LATERAL (SELECT renewed_at FROM policy_terms
        WHERE owner_id = p.owner_id AND policy_id = p.id
        ORDER BY renewed_at DESC LIMIT 1) t ON true
      WHERE p.owner_id = $1 AND ($2::uuid IS NULL OR p.id > $2::uuid)
      ORDER BY p.id LIMIT $3`,
      [ownerId, cursor ?? null, limit + 1],
    );
    return {
      items: rows.slice(0, limit),
      nextCursor: rows.length > limit ? rows[limit - 1].id : null,
    };
  }

  async countThisMonth(ownerId: string): Promise<number> {
    const rows: { count: string }[] = await this.database.query(
      `
      SELECT count(*)::text AS count FROM policy_terms WHERE owner_id = $1
        AND renewed_at >= (date_trunc('month', now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata')
        AND renewed_at < ((date_trunc('month', now() AT TIME ZONE 'Asia/Kolkata') + interval '1 month') AT TIME ZONE 'Asia/Kolkata')`,
      [ownerId],
    );
    return Number(rows[0].count);
  }

  async logCall(ownerId: string, policyId: string, input: LogCallDto) {
    return this.database.transaction(async (manager) => {
      const rows: { id: string }[] = await manager.query(
        'SELECT id FROM policies WHERE id = $1 AND owner_id = $2 FOR UPDATE',
        [policyId, ownerId],
      );
      if (!rows.length) return false;
      await manager.query(
        `INSERT INTO call_logs(id, owner_id, policy_id, outcome, response, next_followup_date, notes)
        VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [
          randomUUID(),
          ownerId,
          policyId,
          input.outcome,
          input.response,
          input.next_followup_date,
          input.notes,
        ],
      );
      return true;
    });
  }

  async renewPolicy(ownerId: string, policyId: string, input: RenewPolicyDto) {
    return this.database.transaction(async (manager) => {
      const rows: LockedPolicy[] = await manager.query(
        `SELECT id, start_date::text, renewal_date::text, premium_amount
        FROM policies WHERE id = $1 AND owner_id = $2 FOR UPDATE`,
        [policyId, ownerId],
      );
      const policy = rows[0];
      if (!policy) return 'missing' as const;
      if (policy.renewal_date !== input.expected_renewal_date)
        return 'conflict' as const;
      if (input.new_renewal_date <= policy.renewal_date)
        return 'invalid-date' as const;
      await manager.query(
        `INSERT INTO policy_terms(id, owner_id, policy_id, start_date, renewal_date, premium_amount)
        VALUES ($1,$2,$3,$4,$5,$6)`,
        [
          randomUUID(),
          ownerId,
          policyId,
          policy.start_date,
          policy.renewal_date,
          policy.premium_amount,
        ],
      );
      await manager.query(
        `UPDATE policies SET start_date = renewal_date, renewal_date = $3,
        premium_amount = $4, status = 'Renewed', updated_at = clock_timestamp()
        WHERE id = $1 AND owner_id = $2`,
        [policyId, ownerId, input.new_renewal_date, input.new_premium],
      );
      return 'renewed' as const;
    });
  }

  async importReport(ownerId: string, report: ReportImport) {
    return this.database.transaction(async (manager) => {
      const customers: CustomerEntity[] = [];
      const policies: PolicyEntity[] = [];
      for (const row of report.rows) {
        const { customerName, policy } = policyValues(row, report.insurer);
        const detailValues: Record<string, string> = {
          vehicle_type: row.vehicle_type,
          vehicle_registration: row.regn_no,
          vehicle_make: row.vehicle_make,
          vehicle_model: row.vehicle_model,
          expiry_date: policy.renewal_date,
          ncb_percent: row.ncb_percent,
          od_premium: row.od_prem,
          tp_premium: row.tp_prem,
          total_premium: row.premium_amount,
        };
        const customerId = randomUUID();
        customers.push(
          manager.create(CustomerEntity, {
            id: customerId,
            ownerId,
            fullName: customerName,
            phone: null,
            whatsapp: null,
            email: null,
            address: null,
            notes: null,
            details: Object.fromEntries(
              customerDetailFields.map((key) => [key, detailValues[key] ?? '']),
            ),
          }),
        );
        policies.push(
          manager.create(PolicyEntity, {
            id: randomUUID(),
            ownerId,
            customerId,
            policyNumber: policy.policy_number.trim().toUpperCase(),
            insurerName: report.insurer,
            policyType: policy.policy_type,
            sumAssured: policy.sum_assured,
            premiumAmount: policy.premium_amount,
            netPremium: policy.net_premium,
            startDate: policy.start_date,
            renewalDate: policy.renewal_date,
            status: policy.status,
            sourceDetails: row,
          }),
        );
      }
      await manager.insert(CustomerEntity, customers);
      await manager.insert(PolicyEntity, policies);
      return { imported: policies.length, skipped: [] as string[] };
    });
  }
}
