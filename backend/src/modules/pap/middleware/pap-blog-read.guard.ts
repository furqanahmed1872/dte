import type { NextFunction, Request, Response } from 'express';
import { env } from '../../../config/env';
import { UnauthorizedError } from '../../../errors/app-error';

/**
 * Optional Bearer guard for website blog reads.
 * When PAP_PUBLIC_BLOG_TOKEN is set, require it.
 */
export function papBlogReadGuard(req: Request, _res: Response, next: NextFunction): void {
  const token = env.PAP_PUBLIC_BLOG_TOKEN;
  if (!token) {
    next();
    return;
  }

  const header = req.headers.authorization;
  if (header === `Bearer ${token}`) {
    next();
    return;
  }

  throw new UnauthorizedError('Invalid or missing blog API token');
}
