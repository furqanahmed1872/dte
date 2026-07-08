import morgan from 'morgan';
import { env } from '../config/env';
import { morganStream } from '../config/logger';

const morganFormat =
  env.NODE_ENV === 'production'
    ? ':remote-addr - :method :url HTTP/:http-version :status :res[content-length] - :response-time ms'
    : ':method :url :status :response-time ms - :res[content-length]';

export const httpLogger = morgan(morganFormat, {
  stream: morganStream,
  skip: (req) => {
    const url = req.url ?? '';
    return (
      url.startsWith(env.SWAGGER_PATH) ||
      url === '/health' ||
      url.startsWith('/health?') ||
      url === '/api/v1/health' ||
      url.startsWith('/api/v1/health?')
    );
  },
});
