import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
@Entity('policies')
@Index('idx_policies_owner_renewal', ['ownerId', 'renewalDate'])
@Index('idx_policies_owner_policy_number', ['ownerId', 'policyNumber'])
export class PolicyEntity {
  @PrimaryColumn('uuid') id!: string;
  @Column({ name: 'owner_id', type: 'uuid' }) ownerId!: string;
  @Column({ name: 'customer_id', type: 'uuid' }) customerId!: string;
  @Column({ name: 'policy_number', type: 'varchar', length: 100 })
  policyNumber!: string;
  @Column({ name: 'insurer_name', type: 'varchar', length: 150 })
  insurerName!: string;
  @Column({ name: 'policy_type', type: 'varchar', length: 150 })
  policyType!: string;
  @Column({
    name: 'sum_assured',
    type: 'numeric',
    precision: 15,
    scale: 2,
    nullable: true,
  })
  sumAssured!: string | null;
  @Column({ name: 'premium_amount', type: 'numeric', precision: 15, scale: 2 })
  premiumAmount!: string;
  @Column({
    name: 'net_premium',
    type: 'numeric',
    precision: 15,
    scale: 2,
    nullable: true,
  })
  netPremium!: string | null;
  @Column({ name: 'start_date', type: 'date' }) startDate!: string;
  @Column({ name: 'renewal_date', type: 'date' }) renewalDate!: string;
  @Column({ type: 'varchar', length: 24, default: 'Active' }) status!: string;
  @Column({
    name: 'source_details',
    type: 'jsonb',
    default: () => "'{}'::jsonb",
  })
  sourceDetails!: Record<string, string>;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
