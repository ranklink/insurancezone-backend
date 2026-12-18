import {
  IsDateString,
  IsEmail,
  IsOptional,
  ValidateIf,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Transform } from 'class-transformer';
export class CreateCustomerDto {
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  @Matches(/\S/)
  full_name!: string;
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.replace(/[\s()-]/g, '') : value,
  )
  @IsOptional()
  @IsString()
  @MaxLength(32)
  @Matches(/^(?:$|(?:\+?91|0)?[6-9]\d{9})$/)
  phone?: string | null;
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.replace(/[\s()-]/g, '') : value,
  )
  @IsOptional()
  @IsString()
  @MaxLength(32)
  @Matches(/^(?:$|(?:\+?91|0)?[6-9]\d{9})$/)
  whatsapp?: string | null;
  @ValidateIf(
    (_, value) => value !== undefined && value !== null && value !== '',
  )
  @IsEmail()
  @MaxLength(254)
  email?: string | null;
  @IsOptional()
  @IsString()
  @MaxLength(500)
  address?: string | null;
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  notes?: string | null;
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(100)
  vehicle_type?: string;
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(30)
  vehicle_registration?: string;
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(100)
  vehicle_make?: string;
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(100)
  vehicle_model?: string;
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(1000)
  add_on_covers?: string;
  @ValidateIf((_, value) => value !== undefined && value !== '')
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  expiry_date?: string;
  @ValidateIf((_, value) => value !== undefined)
  @Matches(/^(?:$|100(?:\.0{1,2})?|\d{1,2}(?:\.\d{1,2})?)$/)
  ncb_percent?: string;
  @ValidateIf((_, value) => value !== undefined)
  @Matches(/^(?:$|\d{1,12}(?:\.\d{1,2})?)$/)
  od_premium?: string;
  @ValidateIf((_, value) => value !== undefined)
  @Matches(/^(?:$|\d{1,12}(?:\.\d{1,2})?)$/)
  tp_premium?: string;
  @ValidateIf((_, value) => value !== undefined)
  @Matches(/^(?:$|\d{1,12}(?:\.\d{1,2})?)$/)
  total_premium?: string;
}
