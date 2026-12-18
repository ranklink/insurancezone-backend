import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { SupabaseAuthGuard } from '../auth/supabase-auth/supabase-auth.guard.js';
import type { AuthenticatedRequest } from '../auth/supabase-auth/supabase-auth.guard.js';
import { ListQueryDto } from '../database/list-query.dto.js';
import { LogCallDto, RenewPolicyDto } from './dto/workspace.dto.js';
import { WorkspaceService } from './workspace.service.js';

@ApiTags('workspace')
@ApiBearerAuth()
@Controller()
@UseGuards(SupabaseAuthGuard)
export class WorkspaceController {
  constructor(private readonly workspace: WorkspaceService) {}

  @Get('workspace/policies')
  listPolicies(
    @Req() request: AuthenticatedRequest,
    @Query() query: ListQueryDto,
  ) {
    return this.workspace.listPolicies(
      request.user.sub,
      query.limit,
      query.cursor,
    );
  }

  @Get('renewals/count-this-month')
  countThisMonth(@Req() request: AuthenticatedRequest) {
    return this.workspace.countThisMonth(request.user.sub);
  }

  @Post('policies/:id/calls')
  logCall(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: LogCallDto,
  ) {
    return this.workspace.logCall(request.user.sub, id, input);
  }

  @Post('policies/:id/renewals')
  @HttpCode(200)
  renewPolicy(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: RenewPolicyDto,
  ) {
    return this.workspace.renewPolicy(request.user.sub, id, input);
  }

  @Post('imports/report')
  importReport(@Req() request: AuthenticatedRequest, @Body() input: unknown) {
    return this.workspace.importReport(request.user.sub, input);
  }
}
