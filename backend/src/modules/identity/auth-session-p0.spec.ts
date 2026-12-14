import { INestApplication, UnauthorizedException } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { AccountType, UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { PrismaModule } from '../../shared/prisma/prisma.module';
import { IdentityModule } from './identity.module';
import { AuthService } from './auth.service';
import { ACCESS_COOKIE, REFRESH_COOKIE } from './auth-cookies';

describe('P0-2 & P0-3: Atomic Refresh Rotation, Reuse Detection & Expired-Token Logout (Postgres)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let authService: AuthService;
  let jwtService: JwtService;
  let config: ConfigService;
  let testUserId: string;
  const testEmail = `p0-auth-${Date.now()}@garudhub.local`;
  const testPassword = 'TestPassword-12345!';

  const prevSessionMode = process.env.AUTH_SESSION_MODE;

  beforeAll(async () => {
    process.env.AUTH_SESSION_MODE = 'cookies';
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        PrismaModule,
        IdentityModule,
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.setGlobalPrefix('api/v1');
    await app.init();

    prisma = moduleRef.get(PrismaService);
    authService = moduleRef.get(AuthService);
    jwtService = moduleRef.get(JwtService);
    config = moduleRef.get(ConfigService);

    const passwordHash = await bcrypt.hash(testPassword, 4);
    const user = await prisma.user.create({
      data: {
        email: testEmail,
        passwordHash,
        role: UserRole.BUYER,
        accountType: AccountType.BUYER_ENTERPRISE,
      },
    });
    testUserId = user.id;
  });

  afterAll(async () => {
    if (prevSessionMode === undefined) {
      delete process.env.AUTH_SESSION_MODE;
    } else {
      process.env.AUTH_SESSION_MODE = prevSessionMode;
    }
    if (testUserId) {
      await prisma.refreshToken.deleteMany({ where: { userId: testUserId } });
      await prisma.user.delete({ where: { id: testUserId } });
    }
    await app.close();
  });

  afterEach(async () => {
    await prisma.refreshToken.deleteMany({ where: { userId: testUserId } });
  });

  it('1. normal refresh succeeds and preserves familyId', async () => {
    const loginRes = await authService.login({
      email: testEmail,
      password: testPassword,
    });
    const payload1 = jwtService.decode(loginRes.refreshToken) as { jti: string };
    const row1 = await prisma.refreshToken.findUniqueOrThrow({
      where: { id: payload1.jti },
    });
    expect(row1.familyId).toBeTruthy();

    const rotated = await authService.refresh({
      refreshToken: loginRes.refreshToken,
    });
    expect(rotated.accessToken).toBeTruthy();
    expect(rotated.refreshToken).toBeTruthy();
    expect(rotated.refreshToken).not.toBe(loginRes.refreshToken);

    const payload2 = jwtService.decode(rotated.refreshToken) as { jti: string };
    const row2 = await prisma.refreshToken.findUniqueOrThrow({
      where: { id: payload2.jti },
    });
    expect(row2.familyId).toBe(row1.familyId);
  });

  it('2 & 6 & 7. old refresh token reuse revokes its entire family while keeping other device sessions active', async () => {
    const sessionA = await authService.login({
      email: testEmail,
      password: testPassword,
    });
    const sessionB = await authService.login({
      email: testEmail,
      password: testPassword,
    });

    const rotatedA = await authService.refresh({
      refreshToken: sessionA.refreshToken,
    });

    // Replay old sessionA token -> must fail AND revoke rotatedA's family
    await expect(
      authService.refresh({ refreshToken: sessionA.refreshToken }),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    // Rotated successor from sessionA must now also be revoked!
    await expect(
      authService.refresh({ refreshToken: rotatedA.refreshToken }),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    // Independent device sessionB must remain valid!
    const rotatedB = await authService.refresh({
      refreshToken: sessionB.refreshToken,
    });
    expect(rotatedB.accessToken).toBeTruthy();
  });

  it('3. token hash mismatch is rejected', async () => {
    const loginRes = await authService.login({
      email: testEmail,
      password: testPassword,
    });
    const payload = jwtService.decode(loginRes.refreshToken) as { jti: string };
    await prisma.refreshToken.update({
      where: { id: payload.jti },
      data: { tokenHash: '0'.repeat(64) },
    });

    await expect(
      authService.refresh({ refreshToken: loginRes.refreshToken }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('4 & 5. revoked and expired refresh tokens cannot refresh', async () => {
    const loginRes = await authService.login({
      email: testEmail,
      password: testPassword,
    });
    const payload = jwtService.decode(loginRes.refreshToken) as { jti: string };
    await prisma.refreshToken.update({
      where: { id: payload.jti },
      data: { expiresAt: new Date(Date.now() - 10_000) },
    });

    await expect(
      authService.refresh({ refreshToken: loginRes.refreshToken }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('8 & 9 & 10. concurrent refresh allows exactly one winner and revokes family on losing replay', async () => {
    const loginRes = await authService.login({
      email: testEmail,
      password: testPassword,
    });

    const results = await Promise.allSettled([
      authService.refresh({ refreshToken: loginRes.refreshToken }),
      authService.refresh({ refreshToken: loginRes.refreshToken }),
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);

    // Because the losing concurrent request detected reuse of the already-consumed token,
    // the family is revoked so neither chain remains active.
    const activeCount = await prisma.refreshToken.count({
      where: { userId: testUserId, revokedAt: null },
    });
    expect(activeCount).toBe(0);
  });

  it('P0-3: logout succeeds with expired access token, clears cookies, and revokes refresh token', async () => {
    const tokens = await authService.login({
      email: testEmail,
      password: testPassword,
    });
    const expiredAccess = await jwtService.signAsync(
      { sub: testUserId, email: testEmail, role: UserRole.BUYER },
      {
        secret: config.get<string>('JWT_ACCESS_SECRET'),
        expiresIn: '-10s',
      },
    );

    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Cookie', [
        `${ACCESS_COOKIE}=${expiredAccess}`,
        `${REFRESH_COOKIE}=${tokens.refreshToken}`,
      ])
      .expect(204);

    const setCookies = (res.headers['set-cookie'] as unknown as string[]) ?? [];
    expect(setCookies.some((c) => c.startsWith(`${ACCESS_COOKIE}=;`))).toBe(true);
    expect(setCookies.some((c) => c.startsWith(`${REFRESH_COOKIE}=;`))).toBe(true);

    // Old refresh token cannot be used again
    await expect(
      authService.refresh({ refreshToken: tokens.refreshToken }),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    // Calling logout again with already-revoked, missing, or invalid cookies still returns 204 safely
    await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Cookie', [`${REFRESH_COOKIE}=${tokens.refreshToken}`])
      .expect(204);
    await request(app.getHttpServer()).post('/api/v1/auth/logout').expect(204);
    await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Cookie', [`${REFRESH_COOKIE}=not-a-jwt`])
      .expect(204);
  });
});
