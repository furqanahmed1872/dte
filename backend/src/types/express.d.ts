declare global {
  namespace Express {
    interface Request {
      /** Populated by shared auth middleware after JWT verification. */
      user?: {
        sub: string;
        email: string;
      };
    }
  }
}

export {};
