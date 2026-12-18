import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  createRemoteJWKSet,
  decodeProtectedHeader,
  jwtVerify,
  type JWTPayload,
} from 'jose';
import type { Request } from 'express';

export interface SupabaseUser extends JWTPayload {
  sub: string;
  role: 'authenticated';
  email?: string;
}

export type AuthenticatedRequest = Request & { user: SupabaseUser };

@Injectable()
export class SupabaseAuthGuard implements CanActivate {
  private readonly issuer: string;
  private readonly jwks: ReturnType<typeof createRemoteJWKSet>;

  constructor(private readonly config: ConfigService) {
    const supabaseUrl = config.getOrThrow<string>('SUPABASE_URL').replace(/\/+$/, '');
    this.issuer = `${supabaseUrl}/auth/v1`;
    this.jwks = createRemoteJWKSet(
      new URL('/auth/v1/.well-known/jwks.json', supabaseUrl),
    );
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authorization = request.headers.authorization;
    const token = authorization?.startsWith('Bearer ')
      ? authorization.slice('Bearer '.length).trim()
      : '';

    if (!token) {
      throw new UnauthorizedException('A bearer access token is required.');
    }

    try {
      const { alg } = decodeProtectedHeader(token);
      const verified = alg === 'HS256'
        ? await this.verifyLegacyToken(token)
        : await jwtVerify(token, this.jwks, {
            issuer: this.issuer,
            audience: 'authenticated',
            algorithms: ['ES256', 'RS256', 'EdDSA'],
          });

      if (
        typeof verified.payload.sub !== 'string' ||
        verified.payload.role !== 'authenticated'
      ) {
        throw new Error('Token is missing authenticated-user claims.');
      }

      request.user = verified.payload as SupabaseUser;
      return true;
    } catch {
      throw new UnauthorizedException('The access token is invalid or expired.');
    }
  }

  private async verifyLegacyToken(token: string) {
    const secret = this.config.get<string>('SUPABASE_JWT_SECRET');
    if (!secret) throw new Error('Legacy JWT signing key is not configured.');

    return jwtVerify(token, new TextEncoder().encode(secret), {
      issuer: this.issuer,
      audience: 'authenticated',
      algorithms: ['HS256'],
    });
  }
}
