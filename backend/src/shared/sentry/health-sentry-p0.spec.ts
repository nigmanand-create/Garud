import {
  BadRequestException,
  INestApplication,
  InternalServerErrorException,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppController } from '../../app.controller';
import { PrismaService } from '../prisma/prisma.service';
import { SentryGlobalFilter } from './sentry-exception.filter';
import { redactSentryEvent } from './sentry.init';

describe('P0-6 Health Liveness/Readiness & Sentry Filter', () => {
  let app: INestApplication;
  const prismaMock = {
    $queryRaw: jest.fn(),
  };

  beforeEach(async () => {
    jest.restoreAllMocks();
    prismaMock.$queryRaw.mockReset();

    const moduleRef = await Test.createTestingModule({
      controllers: [AppController],
      providers: [{ provide: PrismaService, useValue: prismaMock }],
    }).compile();

    app = moduleRef.createNestApplication();
    const { httpAdapter } = app.get(HttpAdapterHost);
    app.useGlobalFilters(new SentryGlobalFilter(httpAdapter));
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('1 & 2. liveness stays 200 even when database is disconnected', async () => {
    prismaMock.$queryRaw.mockRejectedValue(new Error('P1001: db down'));
    const res = await request(app.getHttpServer())
      .get('/api/v1/health')
      .expect(200);
    expect(res.body).toEqual({ status: 'ok', service: 'garudhub-api' });
  });

  it('3. readiness returns 200 when database connectivity succeeds', async () => {
    prismaMock.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);
    const res = await request(app.getHttpServer())
      .get('/api/v1/health/ready')
      .expect(200);
    expect(res.body).toEqual({
      status: 'ready',
      service: 'garudhub-api',
      database: 'up',
    });
  });

  it('4 & 5. readiness returns 503 without leaking internal DB details when DB fails', async () => {
    prismaMock.$queryRaw.mockRejectedValue(
      new Error('postgresql://user:secret@internal-host:5434/garudhub'),
    );
    const res = await request(app.getHttpServer())
      .get('/api/v1/health/ready')
      .expect(503);
    expect(res.body).toEqual({
      status: 'not_ready',
      service: 'garudhub-api',
      database: 'unavailable',
    });
    expect(JSON.stringify(res.body)).not.toContain('secret');
    expect(JSON.stringify(res.body)).not.toContain('internal-host');
  });

  it('6 & 8. SentryGlobalFilter captures 5xx and ignores 4xx', () => {
    const captureSpy = jest.fn();
    const { httpAdapter } = app.get(HttpAdapterHost);
    const filter = new SentryGlobalFilter(httpAdapter, captureSpy);
    const fakeHost = {
      switchToHttp: () => ({
        getResponse: () => ({
          status: () => ({ json: () => undefined }),
          json: () => undefined,
        }),
        getRequest: () => ({}),
      }),
      getType: () => 'http',
    } as never;

    const baseCatch = jest
      .spyOn(Object.getPrototypeOf(SentryGlobalFilter.prototype), 'catch')
      .mockImplementation(() => undefined);

    filter.catch(new BadRequestException('bad input'), fakeHost);
    expect(captureSpy).not.toHaveBeenCalled();

    const err500 = new InternalServerErrorException('boom');
    filter.catch(err500, fakeHost);
    expect(captureSpy).toHaveBeenCalledWith(err500);

    baseCatch.mockRestore();
  });

  it('7. redactSentryEvent strips authorization, cookies, and secret fields', () => {
    const sanitized = redactSentryEvent({
      request: {
        headers: {
          authorization: 'Bearer top-secret-jwt',
          cookie: 'garud_access=abc',
          'x-request-id': 'req-123',
        },
        cookies: { garud_access: 'abc' },
      },
      extra: {
        password: '123',
        refreshToken: 'xyz',
        safeField: 'ok',
      },
    } as never);

    expect(sanitized.request?.headers?.authorization).toBe('[Filtered]');
    expect(sanitized.request?.headers?.cookie).toBe('[Filtered]');
    expect(sanitized.request?.headers?.['x-request-id']).toBe('req-123');
    expect(sanitized.extra?.password).toBe('[Filtered]');
    expect(sanitized.extra?.refreshToken).toBe('[Filtered]');
    expect(sanitized.extra?.safeField).toBe('ok');
  });
});
