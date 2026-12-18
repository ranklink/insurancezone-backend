import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialRenewdeskSchema1740000000000 implements MigrationInterface {
  name = 'InitialRenewdeskSchema1740000000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query("CREATE TABLE customers (id uuid PRIMARY KEY, owner_id uuid NOT NULL, full_name varchar(120) NOT NULL, phone varchar(32), whatsapp varchar(32), email varchar(254), address varchar(500), notes text, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now())");
    await queryRunner.query('CREATE UNIQUE INDEX uq_customers_owner_id ON customers (id, owner_id)');
    await queryRunner.query('CREATE INDEX idx_customers_owner_created ON customers (owner_id, created_at DESC)');
    await queryRunner.query("CREATE TABLE policies (id uuid PRIMARY KEY, owner_id uuid NOT NULL, customer_id uuid NOT NULL, policy_number varchar(100) NOT NULL, insurer_name varchar(150) NOT NULL, policy_type varchar(150) NOT NULL, sum_assured numeric(15,2), premium_amount numeric(15,2) NOT NULL, net_premium numeric(15,2), start_date date NOT NULL, renewal_date date NOT NULL, status varchar(24) NOT NULL DEFAULT 'Active', source_details jsonb NOT NULL DEFAULT '{}'::jsonb, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), CONSTRAINT fk_policies_customer_owner FOREIGN KEY (customer_id, owner_id) REFERENCES customers(id, owner_id) ON DELETE CASCADE, CONSTRAINT chk_policies_status CHECK (status IN ('Active','Renewal Due','Overdue','Renewed','Lapsed','Cancelled')))");
    await queryRunner.query('CREATE UNIQUE INDEX uq_policies_owner_policy_number ON policies (owner_id, policy_number)');
    await queryRunner.query('CREATE INDEX idx_policies_owner_renewal ON policies (owner_id, renewal_date)');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE policies');
    await queryRunner.query('DROP TABLE customers');
  }
}
