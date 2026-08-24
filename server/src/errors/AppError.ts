/**
 * AppError — Domain-specific error class.
 * Carries an HTTP status code and a machine-readable error code for the API.
 * All thrown errors should be instances of AppError so the error handler
 * can format them consistently without exposing internal details.
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(message: string, code: string, statusCode: number) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.statusCode = statusCode;
    // Restore prototype chain (required when extending built-in classes in TS)
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

// ─── Convenience factory functions ───────────────────────────────────────────

export const unauthorized = (message = 'Unauthorized.') =>
  new AppError(message, 'UNAUTHORIZED', 401);

export const invalidCredentials = () =>
  new AppError('Invalid email or password.', 'INVALID_CREDENTIALS', 401);

export const forbidden = (message = 'Forbidden.') =>
  new AppError(message, 'FORBIDDEN', 403);

export const notFound = (resource: string) =>
  new AppError(`${resource} not found.`, 'NOT_FOUND', 404);

export const habitNotFound = () =>
  new AppError('Habit not found.', 'HABIT_NOT_FOUND', 404);

export const userAlreadyExists = () =>
  new AppError(
    'An account with that email already exists.',
    'USER_ALREADY_EXISTS',
    409
  );

export const validationError = (message: string) =>
  new AppError(message, 'VALIDATION_ERROR', 400);

export const futureDate = () =>
  new AppError(
    'You cannot check in for a future date.',
    'FUTURE_DATE',
    400
  );

export const dateBeforeHabitCreation = (habitCreationLocalDate: string) =>
  new AppError(
    `You cannot check in before the habit was created (earliest valid date: ${habitCreationLocalDate}).`,
    'DATE_BEFORE_HABIT_CREATION',
    400
  );

export const duplicateCheckIn = (localDate: string) =>
  new AppError(
    `A check-in already exists for this habit on ${localDate}.`,
    'DUPLICATE_CHECKIN',
    409
  );
