import express, { type Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import { env, isAllowedCorsOrigin } from './config/env';
import { httpLogger } from './middleware/morgan.middleware';
import { errorHandler, notFoundHandler } from './middleware/error-handler';
import { setupSwagger } from './docs/swagger';
import routes from './routes';
import calendlyWebhookRoutes from './modules/pap/routes/calendly-webhook.routes';
import recallWebhookRoutes from './modules/pap/routes/recall-webhook.routes';
import { healthController } from './shared/health/controllers/health.controller';
import { asyncHandler } from './middleware/async-handler';
import morgan from 'morgan';

export function createApp(): Application {
  const app = express();
  app.use(morgan("dev"))
  app.set('trust proxy', 1);

  setupSwagger(app);

  app.use(
    helmet({
      contentSecurityPolicy: env.SWAGGER_ENABLED ? false : undefined,
    }),
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (isAllowedCorsOrigin(origin)) {
          callback(null, true);
          return;
        }

        callback(null, false);
      },
      credentials: true,
    }),
  );
  app.use(compression());

  // Calendly webhooks require the raw request body for HMAC signature verification.
  app.use(
    `${env.API_PREFIX}/pap/webhooks/calendly`,
    express.raw({ type: 'application/json', limit: '256kb' }),
    calendlyWebhookRoutes,
  );

  // Recall webhooks require the raw request body for Svix signature verification.
  app.use(
    `${env.API_PREFIX}/pap/webhooks/recall`,
    express.raw({ type: 'application/json', limit: '256kb' }),
    recallWebhookRoutes,
  );

  app.use(express.json({ limit: '10kb' }));
  app.use(express.urlencoded({ extended: true, limit: '10kb' }));
  app.use(httpLogger);

  app.get('/health', asyncHandler(healthController.getHealth));
  app.use(env.API_PREFIX, routes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
