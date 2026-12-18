import { PartialType } from '@nestjs/mapped-types';
import { CreatePolicyDto } from './create-policy.dto.js';

export class UpdatePolicyDto extends PartialType(CreatePolicyDto, {
  skipNullProperties: false,
}) {}
