import 'reflect-metadata';
import { validateEnv } from './env.validation';

describe('env.validation — production CSRF origin & secret checks', () => {
  const validProdBase = {
    NODE_ENV: 'production',
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/garudhub',
    JWT_ACCESS_SECRET: 'a'.repeat(32) + '-prod-access-9x8y7z',
    JWT_REFRESH_SECRET: 'b'.repeat(32) + '-prod-refresh-1w2v3u',
    UPLOAD_STORAGE: 's3',
    S3_BUCKET: 'garudhub-prod-uploads',
    S3_REGION: 'ap-south-1',
    S3_ACCESS_KEY_ID: 'AKIAEXAMPLE123456',
    S3_SECRET_ACCESS_KEY: 'secret-example-key-123456',
    PUBLIC_APP_URL: 'https://garudhub.me',
  };

  it('accepts valid production env with PUBLIC_APP_URL and ALLOWED_ORIGINS', () => {
    expect(() =>
      validateEnv({
        ...validProdBase,
        ALLOWED_ORIGINS: 'https://www.garudhub.me,https://admin.garudhub.me:8443',
      }),
    ).not.toThrow();
  });

  it('rejects missing PUBLIC_APP_URL in production', () => {
    const { PUBLIC_APP_URL: _removed, ...rest } = validProdBase;
    expect(() => validateEnv(rest)).toThrow(/PUBLIC_APP_URL is required in production/);
  });

  it.each([
    ['wildcard', 'https://*.garudhub.me'],
    ['malformed', 'not-a-url'],
    ['unexpected path', 'https://garudhub.me/unexpected'],
    ['query string', 'https://garudhub.me?foo=bar'],
    ['credentials', 'https://user:pass@garudhub.me'],
  ])('rejects %s in PUBLIC_APP_URL (%s)', (_label, badUrl) => {
    expect(() =>
      validateEnv({
        ...validProdBase,
        PUBLIC_APP_URL: badUrl,
      }),
    ).toThrow(/PUBLIC_APP_URL must be an exact/);
  });

  it.each([
    ['wildcard', 'https://garudhub.me,*'],
    ['wildcard subdomain', 'https://*.garudhub.me'],
    ['malformed', 'not-a-url'],
    ['unexpected path', 'https://www.garudhub.me/app'],
  ])('rejects %s in ALLOWED_ORIGINS (%s)', (_label, badOrigins) => {
    expect(() =>
      validateEnv({
        ...validProdBase,
        ALLOWED_ORIGINS: badOrigins,
      }),
    ).toThrow(/ALLOWED_ORIGINS contains an invalid origin/);
  });

  it('allows development env without PUBLIC_APP_URL', () => {
    expect(() =>
      validateEnv({
        NODE_ENV: 'development',
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/garudhub',
        JWT_ACCESS_SECRET: 'dev-secret-at-least-32-characters-long',
        JWT_REFRESH_SECRET: 'dev-refresh-at-least-32-characters-long',
      }),
    ).not.toThrow();
  });
});
