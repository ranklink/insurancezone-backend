import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SupabaseAuthGuard } from './supabase-auth/supabase-auth.guard.js';
import type { AuthenticatedRequest } from './supabase-auth/supabase-auth.guard.js';

@ApiTags('auth')
@ApiBearerAuth()
@Controller('auth')
@UseGuards(SupabaseAuthGuard)
export class AuthController {
  @Get('me')
  @ApiOperation({ summary: 'Return the verified signed-in user' })
  getCurrentUser(@Req() request: AuthenticatedRequest) {
    return {
      id: request.user.sub,
      email: request.user.email ?? null,
      role: request.user.role,
      // Application authorization cannot come from user-editable user_metadata.
      isAdmin: false,
    };
  }

  @Get('agents')
  getAgents(@Req() request: AuthenticatedRequest) {
    // This API isolates data by owner; there is no cross-account agent directory.
    return [{ id: request.user.sub, name: request.user.email ?? 'My account' }];
  }
}
