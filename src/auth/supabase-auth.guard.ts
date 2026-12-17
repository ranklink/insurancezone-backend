import { CanActivate, Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Request } from "express";
import { createRemoteJWKSet, jwtVerify } from "jose";

export interface AuthenticatedUser {
  id: string;
  email: string | null;
  role: string | null;
}

type AuthenticatedRequest = Request & { user?: AuthenticatedUser };

@Injectable()
export class SupabaseAuthGuard implements CanActivate {
  private readonly jwks: ReturnType<typeof createRemoteJWKSet>;
  private readonly issuer: string;

  constructor(config: ConfigService) {
    const supabaseUrl = config.getOrThrow<string>("SUPABASE_URL").replace(/\/$/, "");
    this.issuer = `${supabaseUrl}/auth/v1`;
    this.jwks = createRemoteJWKSet(new URL(`${this.issuer}/.well-known/jwks.json`));
  }

  async canActivate(context: import("@nestjs/common").ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authorization = request.headers.authorization;
    const [scheme, token, extra] = authorization?.split(" ") ?? [];

    if (scheme !== "Bearer" || !token || extra) {
      throw new UnauthorizedException("A valid bearer token is required.");
    }

    try {
      const { payload } = await jwtVerify(token, this.jwks, {
        issuer: this.issuer,
        audience: "authenticated",
      });
      if (typeof payload.sub !== "string") {
        throw new UnauthorizedException("The access token is invalid.");
      }

      request.user = {
        id: payload.sub,
        email: typeof payload.email === "string" ? payload.email : null,
        role: typeof payload.role === "string" ? payload.role : null,
      };
      return true;
    } catch {
      throw new UnauthorizedException("The access token is invalid or expired.");
    }
  }
}
