import {
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  ValidateIf,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
export const POLICY_STATUSES = [
  'Active',
  'Renewal Due',
  'Overdue',
  'Renewed',
  'Lapsed',
  'Cancelled',
] as const;
const moneyPattern = /^\d{1,13}(?:\.\d{1,2})?$/;

export class CreatePolicyDto {
  @IsUUID() customer_id!: string;
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  @Matches(/\S/)
  policy_number!: string;
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  @Matches(/\S/)
  insurer_name!: string;
  @IsString() @MinLength(1) @MaxLength(150) @Matches(/\S/) policy_type!: string;
  @IsOptional() @Matches(moneyPattern) sum_assured?: string | null;
  @Matches(moneyPattern) premium_amount!: string;
  @IsOptional() @Matches(moneyPattern) net_premium?: string | null;
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  start_date!: string;
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  renewal_date!: string;
  @ValidateIf((_, value) => value !== undefined)
  @IsIn(POLICY_STATUSES)
  status?: (typeof POLICY_STATUSES)[number];
}
