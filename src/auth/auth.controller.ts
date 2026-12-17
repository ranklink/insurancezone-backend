import { Controller, Get, Req, UseGuards } from "@nestjs/common";
import type { Request } from "express";
import { SupabaseAuthGuard, type AuthenticatedUser } from "./supabase-auth.guard";

type AuthenticatedRequest = Request & { user: AuthenticatedUser };

@Controller("auth")
@UseGuards(SupabaseAuthGuard)
export class AuthController {
  @Get("me")
  getCurrentUser(@Req() request: AuthenticatedRequest): AuthenticatedUser {
    return request.user;
  }
}
