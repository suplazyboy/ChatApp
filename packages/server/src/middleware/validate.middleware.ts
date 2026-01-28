import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';
import { sendError } from '../utils/response.js';

type ValidationType = 'body' | 'query' | 'params';

export function validate(schema: ZodSchema, type: ValidationType = 'body') {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const data = req[type];
      const result = schema.parse(data);
      req[type] = result;
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const details = error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        sendError(res, 'VALIDATION_ERROR', 'Validation failed', 400, details);
        return;
      }
      next(error);
    }
  };
}
