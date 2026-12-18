import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { MoreThan, Repository } from 'typeorm';
import { CustomerEntity } from '../database/customer.entity.js';
import { CreateCustomerDto } from './dto/create-customer.dto.js';
import { UpdateCustomerDto } from './dto/update-customer.dto.js';

export const customerDetailFields = [
  'vehicle_type',
  'vehicle_registration',
  'vehicle_make',
  'vehicle_model',
  'expiry_date',
  'ncb_percent',
  'od_premium',
  'tp_premium',
  'total_premium',
  'add_on_covers',
] as const;

@Injectable()
export class CustomersService {
  constructor(
    @InjectRepository(CustomerEntity)
    private readonly customers: Repository<CustomerEntity>,
  ) {}

  async list(ownerId: string, limit: number, cursor?: string) {
    const rows = await this.customers.find({
      where: cursor ? { ownerId, id: MoreThan(cursor) } : { ownerId },
      order: { id: 'ASC' },
      take: limit + 1,
    });
    const hasMore = rows.length > limit;
    const items = rows.slice(0, limit);
    return {
      items: items.map((customer) => this.toPublic(customer)),
      nextCursor: hasMore ? (items.at(-1)?.id ?? null) : null,
    };
  }

  async get(ownerId: string, id: string) {
    const customer = await this.customers.findOneBy({ id, ownerId });
    if (!customer) throw new NotFoundException('Customer not found.');
    return this.toPublic(customer);
  }

  async create(ownerId: string, dto: CreateCustomerDto) {
    const customer = this.customers.create({
      id: randomUUID(),
      ownerId,
      fullName: dto.full_name.trim(),
      details: Object.fromEntries(
        customerDetailFields.map((key) => [key, dto[key] ?? '']),
      ),
      phone: dto.phone?.trim() || null,
      whatsapp: dto.whatsapp?.trim() || null,
      email: dto.email?.trim().toLowerCase() || null,
      address: dto.address?.trim() || null,
      notes: dto.notes?.trim() || null,
    });
    return this.toPublic(await this.customers.save(customer));
  }

  async update(ownerId: string, id: string, dto: UpdateCustomerDto) {
    const patch: Partial<CustomerEntity> = {};
    if (dto.full_name !== undefined) patch.fullName = dto.full_name.trim();
    if (dto.phone !== undefined) patch.phone = dto.phone?.trim() || null;
    if (dto.whatsapp !== undefined)
      patch.whatsapp = dto.whatsapp?.trim() || null;
    if (dto.email !== undefined)
      patch.email = dto.email?.trim().toLowerCase() || null;
    if (dto.address !== undefined) patch.address = dto.address?.trim() || null;
    if (dto.notes !== undefined) patch.notes = dto.notes?.trim() || null;

    const details = Object.fromEntries(
      customerDetailFields
        .filter((key) => dto[key] !== undefined)
        .map((key) => [key, dto[key]]),
    );
    if (Object.keys(patch).length === 0 && Object.keys(details).length === 0) {
      throw new BadRequestException('Provide at least one field to update.');
    }
    const result = Object.keys(details).length
      ? await this.customers
          .createQueryBuilder()
          .update(CustomerEntity)
          .set({
            ...patch,
            details: () => 'details || CAST(:details AS jsonb)',
          })
          .where('id = :id AND owner_id = :ownerId', { id, ownerId })
          .setParameter('details', JSON.stringify(details))
          .execute()
      : await this.customers.update({ id, ownerId }, patch);
    if (!result.affected) throw new NotFoundException('Customer not found.');
    return this.get(ownerId, id);
  }

  async remove(ownerId: string, id: string) {
    const result = await this.customers.delete({ id, ownerId });
    if (!result.affected) throw new NotFoundException('Customer not found.');
    return { deleted: true };
  }

  private toPublic(customer: CustomerEntity) {
    return {
      ...Object.fromEntries(
        customerDetailFields.map((key) => [key, customer.details?.[key] ?? '']),
      ),
      id: customer.id,
      full_name: customer.fullName,
      phone: customer.phone,
      whatsapp: customer.whatsapp,
      email: customer.email,
      address: customer.address,
      notes: customer.notes,
      created_at: customer.createdAt,
      updated_at: customer.updatedAt,
    };
  }
}
