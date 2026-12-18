import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { AuthenticatedRequest } from '../auth/supabase-auth/supabase-auth.guard.js';
import { SupabaseAuthGuard } from '../auth/supabase-auth/supabase-auth.guard.js';
import { ListQueryDto } from '../database/list-query.dto.js';
import { CreatePolicyDto } from './dto/create-policy.dto.js';
import { UpdatePolicyDto } from './dto/update-policy.dto.js';
import { PoliciesService } from './policies.service.js';

@ApiTags('policies')
@ApiBearerAuth()
@Controller('policies')
@UseGuards(SupabaseAuthGuard)
export class PoliciesController {
  constructor(private readonly policies: PoliciesService) {}

  @Get()
  list(@Req() request: AuthenticatedRequest, @Query() query: ListQueryDto) {
    return this.policies.list(request.user.sub, query.limit, query.cursor);
  }

  @Get(':id')
  get(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.policies.get(request.user.sub, id);
  }

  @Post()
  create(@Req() request: AuthenticatedRequest, @Body() body: CreatePolicyDto) {
    return this.policies.create(request.user.sub, body);
  }

  @Patch(':id')
  update(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdatePolicyDto,
  ) {
    return this.policies.update(request.user.sub, id, body);
  }

  @Delete(':id')
  remove(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.policies.remove(request.user.sub, id);
  }
}
