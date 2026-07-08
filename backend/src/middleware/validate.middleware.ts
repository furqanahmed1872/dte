import { type Request, type Response, type NextFunction } from 'express';
import { type ZodTypeAny } from 'zod';

type RequestPart = 'body' | 'query' | 'params';

function assignValidatedData<T>(req: Request, part: RequestPart, data: T): void {
  switch (part) {
    case 'body':
      req.body = data;
      break;
    case 'params':
      Object.assign(req.params, data as object);
      break;
    case 'query':
      Object.defineProperty(req, 'query', {
        value: data,
        writable: true,
        configurable: true,
        enumerable: true,
      });
      break;
  }
}

export const validate =
  (schema: ZodTypeAny, part: RequestPart = 'body') =>
  (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req[part]);

    if (!parsed.success) {
      next(parsed.error);
      return;
    }

    assignValidatedData(req, part, parsed.data);
    next();
  };
