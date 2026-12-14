import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join, resolve } from 'path';
import { validateEnv } from '../../config/env.validation';
import { LocalUploadStorage, uploadStorageFactory } from './upload-storage';

const STRONG_SECRET_A = 'a'.repeat(32) + '-prod-access-99';
const STRONG_SECRET_B = 'b'.repeat(32) + '-prod-refresh-99';

function baseProdEnv(overrides: Record<string, string | undefined> = {}) {
  return {
    NODE_ENV: 'production',
    DATABASE_URL: 'postgresql://garud:garud@localhost:5432/garudhub',
    JWT_ACCESS_SECRET: STRONG_SECRET_A,
    JWT_REFRESH_SECRET: STRONG_SECRET_B,
    UPLOAD_STORAGE: 's3',
    S3_BUCKET: 'garud-uploads-prod',
    S3_REGION: 'ap-south-1',
    S3_ACCESS_KEY_ID: 'AKIAEXAMPLE123456',
    S3_SECRET_ACCESS_KEY: 'secret-example-key-value',
    PUBLIC_APP_URL: 'https://garudhub.me',
    ...overrides,
  };
}

describe('P0-1 Upload Storage & Env Validation', () => {
  let tempRoot: string;

  beforeEach(() => {
    tempRoot = mkdtempSync(join(tmpdir(), 'garud-storage-test-'));
  });

  afterEach(() => {
    rmSync(tempRoot, { recursive: true, force: true });
  });

  it('writes and reads normal and nested valid keys in LocalUploadStorage', async () => {
    const config = new ConfigService({ UPLOAD_DIR: tempRoot });
    const storage = new LocalUploadStorage(config);

    await storage.write('listings/org-1/img.png', Buffer.from('hello'));
    const abs = storage.absolutePathForKey('listings/org-1/img.png');
    expect(abs).toBe(resolve(tempRoot, 'listings/org-1/img.png'));

    const stream = storage.openReadStream('listings/org-1/img.png');
    const chunks: Buffer[] = [];
    for await (const c of stream) {
      chunks.push(Buffer.from(c));
    }
    expect(Buffer.concat(chunks).toString()).toBe('hello');
  });

  it.each([
    '../outside.txt',
    'listings/../../etc/passwd',
    '..\\outside.txt',
    '/etc/passwd',
    'C:\\Windows\\System32',
    '',
    '   ',
    '.',
    '..',
    'bad\0key.txt',
  ])('rejects unsafe or invalid key: %s', (badKey) => {
    const config = new ConfigService({ UPLOAD_DIR: tempRoot });
    const storage = new LocalUploadStorage(config);
    expect(() => storage.absolutePathForKey(badKey)).toThrow(
      BadRequestException,
    );
  });

  it('blocks symlink escape outside storage root', () => {
    const outsideDir = mkdtempSync(join(tmpdir(), 'garud-outside-'));
    try {
      const targetFile = join(outsideDir, 'secret.txt');
      writeFileSync(targetFile, 'top-secret');
      symlinkSync(targetFile, join(tempRoot, 'escape.txt'));

      const config = new ConfigService({ UPLOAD_DIR: tempRoot });
      const storage = new LocalUploadStorage(config);
      expect(() => storage.openReadStream('escape.txt')).toThrow(
        BadRequestException,
      );
    } finally {
      rmSync(outsideDir, { recursive: true, force: true });
    }
  });

  it('rejects production startup with UPLOAD_STORAGE=local or unset', () => {
    expect(() =>
      validateEnv(baseProdEnv({ UPLOAD_STORAGE: 'local' })),
    ).toThrow(/UPLOAD_STORAGE must be "s3" or "r2"/);

    expect(() =>
      validateEnv(baseProdEnv({ UPLOAD_STORAGE: undefined })),
    ).toThrow(/UPLOAD_STORAGE must be "s3" or "r2"/);
  });

  it('rejects production startup with missing S3 bucket, region, or credentials', () => {
    expect(() => validateEnv(baseProdEnv({ S3_BUCKET: '' }))).toThrow(
      /S3_BUCKET is required/,
    );
    expect(() => validateEnv(baseProdEnv({ S3_REGION: '' }))).toThrow(
      /S3_REGION is required/,
    );
    expect(() =>
      validateEnv(
        baseProdEnv({ S3_ACCESS_KEY_ID: '', S3_SECRET_ACCESS_KEY: '' }),
      ),
    ).toThrow(/S3 credentials are required/);
  });

  it('allows production startup with valid S3 config', () => {
    expect(() => validateEnv(baseProdEnv())).not.toThrow();
  });

  it('blocks local storage fallback in uploadStorageFactory when NODE_ENV=production', () => {
    const config = new ConfigService({
      NODE_ENV: 'production',
      UPLOAD_STORAGE: 'local',
      UPLOAD_DIR: tempRoot,
    });
    expect(() => uploadStorageFactory(config)).toThrow(
      ServiceUnavailableException,
    );
  });

  it('allows development startup with local storage', () => {
    expect(() =>
      validateEnv({
        NODE_ENV: 'development',
        DATABASE_URL: 'postgresql://garud:garud@localhost:5432/garudhub',
        JWT_ACCESS_SECRET: STRONG_SECRET_A,
        JWT_REFRESH_SECRET: STRONG_SECRET_B,
      }),
    ).not.toThrow();
  });
});
