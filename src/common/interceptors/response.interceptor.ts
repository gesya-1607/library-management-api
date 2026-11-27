import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import type { Response } from 'express';
import { map, type Observable } from 'rxjs';
import type { ApiSuccessResponse } from '../interfaces/api-response.interface.js';

interface PayloadWithMessage<T> {
  message: string;
  data: T;
}

function isPayloadWithMessage<T>(
  value: unknown,
): value is PayloadWithMessage<T> {
  return (
    typeof value === 'object' &&
    value !== null &&
    'message' in value &&
    'data' in value &&
    typeof (value as Record<string, unknown>).message === 'string'
  );
}

@Injectable()
export class ResponseInterceptor<T> implements NestInterceptor<
  T,
  ApiSuccessResponse<T>
> {
  intercept(
    context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<ApiSuccessResponse<T>> {
    const response = context.switchToHttp().getResponse<Response>();

    return next.handle().pipe(
      map((payload) => {
        const statusCode = response.statusCode;

        if (isPayloadWithMessage<T>(payload)) {
          return {
            success: true,
            statusCode,
            message: payload.message,
            data: payload.data,
            timestamp: new Date().toISOString(),
          };
        }

        return {
          success: true,
          statusCode,
          message: 'Permintaan berhasil diproses',
          data: payload,
          timestamp: new Date().toISOString(),
        };
      }),
    );
  }
}
