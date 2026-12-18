import { UnauthorizedException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { SupabaseAuthGuard } from './supabase-auth.guard.js';

describe('SupabaseAuthGuard', () => {
  const config = {
    getOrThrow: () => 'https://example.supabase.co',
    get: () => undefined,
  };
  const guard = new SupabaseAuthGuard(config as never);

  function context(authorization?: string) {
    const request = { headers: { authorization } };
    return {
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
  }

  it('rejects requests without a bearer token', async () => {
    await expect(guard.canActivate(context())).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects malformed bearer tokens', async () => {
    await expect(
      guard.canActivate(context('Bearer not-a-jwt')),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
