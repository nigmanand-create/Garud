import {
  ArgumentsHost,
  Catch,
  HttpException,
  HttpStatus,
  type HttpServer,
} from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { Sentry } from './sentry.init';

@Catch()
export class SentryGlobalFilter extends BaseExceptionFilter {
  constructor(
    applicationRef?: HttpServer,
    private readonly reportError: (err: unknown) => void = (err) => {
      if (Sentry.isInitialized()) {
        Sentry.captureException(err);
      }
    },
  ) {
    super(applicationRef);
  }

  override catch(exception: unknown, host: ArgumentsHost): void {
    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    if (status >= 500) {
      this.reportError(exception);
    }

    super.catch(exception, host);
  }
}
