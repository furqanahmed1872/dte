import { Router } from 'express';
import { asyncHandler } from '../../../middleware/async-handler';
import { validate } from '../../../middleware/validate.middleware';
import { authenticate } from '../../../shared/auth/services/auth.guard';
import { contentIngestSchema } from '../models/content-ingest.schema';
import { papContentIngestController } from '../controllers/content-ingest.controller';

const router = Router();

router.post(
  '/content/ingest',
  authenticate,
  validate(contentIngestSchema, 'body'),
  asyncHandler(papContentIngestController.ingest),
);

export default router;
