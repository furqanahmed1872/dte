import { Router } from 'express';
import { asyncHandler } from '../../../middleware/async-handler';
import { validate } from '../../../middleware/validate.middleware';
import { createBlogAnalyticsEventSchema } from '../models/blog-analytics.schema';
import { blogAnalyticsController } from '../controllers/blog-analytics.controller';

const router = Router();

/** Public real-time blog analytics beacon (peachstatecpa.com). */
router.get('/beacon.js', blogAnalyticsController.getBeaconScript);

router.post(
  '/analytics/events',
  validate(createBlogAnalyticsEventSchema, 'body'),
  asyncHandler(blogAnalyticsController.recordEvent),
);

export default router;
