import {
  Controller,
  Get,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PrismaService } from './shared/prisma/prisma.service';

const READINESS_TIMEOUT_MS = 2000;

@ApiTags('Health')
@Controller()
export class AppController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('health')
  @ApiOperation({ summary: 'Liveness check (process up, no DB dependency)' })
  @ApiOkResponse({
    description: 'API process is running',
    schema: {
      example: { status: 'ok', service: 'garudhub-api' },
    },
  })
  health() {
    return { status: 'ok', service: 'garudhub-api' };
  }

  @Get('health/ready')
  @ApiOperation({ summary: 'Readiness check (verifies PostgreSQL connectivity)' })
  @ApiOkResponse({
    description: 'API and database are ready',
    schema: {
      example: { status: 'ready', service: 'garudhub-api', database: 'up' },
    },
  })
  async ready() {
    let timer: NodeJS.Timeout | undefined;
    try {
      await Promise.race([
        this.prisma.$queryRaw`SELECT 1`,
        new Promise<never>((_resolve, reject) => {
          timer = setTimeout(
            () => reject(new Error('Database readiness timeout')),
            READINESS_TIMEOUT_MS,
          );
        }),
      ]);
      return { status: 'ready', service: 'garudhub-api', database: 'up' };
    } catch {
      throw new ServiceUnavailableException({
        status: 'not_ready',
        service: 'garudhub-api',
        database: 'unavailable',
      });
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
}
