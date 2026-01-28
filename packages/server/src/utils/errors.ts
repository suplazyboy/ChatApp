export class AppError extends Error {
  public readonly code: string;
  public readonly statusCode: number;
  public readonly details?: any;

  constructor(message: string, code: string, statusCode = 400, details?: any) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
    this.name = 'AppError';
    Error.captureStackTrace(this, this.constructor);
  }
}

// Common error factory functions
export const errors = {
  unauthorized: (message = 'Unauthorized') =>
    new AppError(message, 'UNAUTHORIZED', 401),

  forbidden: (message = 'Forbidden') =>
    new AppError(message, 'FORBIDDEN', 403),

  notFound: (resource = 'Resource') =>
    new AppError(`${resource} not found`, 'NOT_FOUND', 404),

  badRequest: (message: string, details?: any) =>
    new AppError(message, 'BAD_REQUEST', 400, details),

  conflict: (message: string) =>
    new AppError(message, 'CONFLICT', 409),

  internal: (message = 'Internal server error') =>
    new AppError(message, 'INTERNAL_ERROR', 500),

  validation: (message: string, details?: any) =>
    new AppError(message, 'VALIDATION_ERROR', 400, details),
};
