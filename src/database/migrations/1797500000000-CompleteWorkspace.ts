import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CompleteWorkspace1797500000000 implements MigrationInterface {
  name = 'CompleteWorkspace1797500000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE customers ADD COLUMN details jsonb NOT NULL DEFAULT '{}'::jsonb`,
    );
    // Reports can contain several terms/versions with the same policy number.
    await queryRunner.query('DROP INDEX uq_policies_owner_policy_number');
    await queryRunner.query(
      'CREATE INDEX idx_policies_owner_policy_number ON policies(owner_id, policy_number)',
    );
    await queryRunner.query(
      'CREATE UNIQUE INDEX uq_policies_id_owner ON policies(id, owner_id)',
    );
    await queryRunner.query(`CREATE TABLE call_logs (
      id uuid PRIMARY KEY, owner_id uuid NOT NULL, policy_id uuid NOT NULL,
      outcome varchar(24) NOT NULL CHECK (outcome IN ('Connected','No Answer','Busy','Wrong Number','Call Back Later')),
      response varchar(24) CHECK (response IN ('Will Renew','Needs Time','Not Interested','Switched Insurer','Already Renewed')),
      next_followup_date date, notes varchar(2000) NOT NULL DEFAULT '',
      called_at timestamptz NOT NULL DEFAULT clock_timestamp(),
      FOREIGN KEY (policy_id, owner_id) REFERENCES policies(id, owner_id) ON DELETE CASCADE
    )`);
    await queryRunner.query(
      'CREATE INDEX idx_call_logs_policy_latest ON call_logs(owner_id, policy_id, called_at DESC)',
    );
    await queryRunner.query(`CREATE TABLE policy_terms (
      id uuid PRIMARY KEY, owner_id uuid NOT NULL, policy_id uuid NOT NULL,
      start_date date NOT NULL, renewal_date date NOT NULL, premium_amount numeric(15,2) NOT NULL CHECK (premium_amount >= 0),
      renewed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
      FOREIGN KEY (policy_id, owner_id) REFERENCES policies(id, owner_id) ON DELETE CASCADE
    )`);
    await queryRunner.query(
      'CREATE INDEX idx_policy_terms_owner_renewed ON policy_terms(owner_id, renewed_at DESC)',
    );
    await queryRunner.query(
      'CREATE INDEX idx_policy_terms_policy_latest ON policy_terms(owner_id, policy_id, renewed_at DESC)',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    // Refuse rollback if imported versions would violate the previous uniqueness rule.
    await queryRunner.query(
      'CREATE UNIQUE INDEX uq_policies_owner_policy_number ON policies(owner_id, policy_number)',
    );
    await queryRunner.query('DROP TABLE policy_terms');
    await queryRunner.query('DROP TABLE call_logs');
    await queryRunner.query('DROP INDEX uq_policies_id_owner');
    await queryRunner.query('DROP INDEX idx_policies_owner_policy_number');
    await queryRunner.query('ALTER TABLE customers DROP COLUMN details');
  }
}
