import { Request, Response, NextFunction } from 'express';
import { AppError } from '../errors/AppError';
import { ZodError } from 'zod';

/**
 * Global Express error handler.
 * All errors thrown anywhere in the app bubble up here.
 * Formats consistent { error: { code, message } } responses.
 * Never exposes internal stack traces to the client.
 */
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  // Handle our own typed errors
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
      },
    });
    return;
  }

  // Handle Zod validation errors
  if (err instanceof ZodError) {
    const message = err.errors.map((e) => e.message).join('; ');
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message,
      },
    });
    return;
  }

  // Handle Prisma unique constraint violations (race-condition safety net)
  if (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code: string }).code === 'P2002'
  ) {
    res.status(409).json({
      error: {
        code: 'DUPLICATE_CHECKIN',
        message: 'A check-in already exists for this habit on that date.',
      },
    });
    return;
  }

  // Unknown error — log internally, return generic message
  console.error('[Unhandled Error]', err);
  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred.',
    },
  });
}
