import {
  IsDateString,
  IsIn,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';

export const CALL_OUTCOMES = [
  'Connected',
  'No Answer',
  'Busy',
  'Wrong Number',
  'Call Back Later',
] as const;
export const CALL_RESPONSES = [
  'Will Renew',
  'Needs Time',
  'Not Interested',
  'Switched Insurer',
  'Already Renewed',
] as const;

export class LogCallDto {
  @IsIn(CALL_OUTCOMES) outcome!: (typeof CALL_OUTCOMES)[number];
  @ValidateIf((_, value) => value !== null)
  @IsIn(CALL_RESPONSES)
  response!: (typeof CALL_RESPONSES)[number] | null;
  @ValidateIf((_, value) => value !== null)
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  next_followup_date!: string | null;
  @IsString() @MaxLength(2000) notes!: string;
}

export class RenewPolicyDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  new_renewal_date!: string;
  @Matches(/^\d{1,12}(?:\.\d{1,2})?$/)
  new_premium!: string;
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  expected_renewal_date!: string;
}
