import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
@Entity('customers')
@Index('idx_customers_owner_created', ['ownerId', 'createdAt'])
@Index('uq_customers_owner_id', ['id', 'ownerId'], { unique: true })
export class CustomerEntity {
  @PrimaryColumn('uuid') id!: string;
  @Column({ name: 'owner_id', type: 'uuid' }) ownerId!: string;
  @Column({ name: 'full_name', type: 'varchar', length: 120 })
  fullName!: string;
  @Column({ type: 'varchar', length: 32, nullable: true }) phone!:
    string | null;
  @Column({ type: 'varchar', length: 32, nullable: true }) whatsapp!:
    string | null;
  @Column({ type: 'varchar', length: 254, nullable: true }) email!:
    string | null;
  @Column({ type: 'varchar', length: 500, nullable: true }) address!:
    string | null;
  @Column({ type: 'text', nullable: true }) notes!: string | null;
  @Column({ type: 'jsonb', default: () => "'{}'::jsonb" }) details!: Record<
    string,
    string
  >;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
