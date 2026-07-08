import { Router } from 'express';
import { asyncHandler } from '../../../middleware/async-handler';
import { webinarPublicController } from '../controllers/webinar-public.controller';
import { papBlogReadGuard } from '../middleware/pap-blog-read.guard';

const router = Router();

/** Website-facing published webinar JSON (`lib/content/webinars.ts` shape). */
router.get('/webinars', papBlogReadGuard, asyncHandler(webinarPublicController.list));
router.get('/webinars/:idOrSlug', papBlogReadGuard, asyncHandler(webinarPublicController.getByIdOrSlug));

export default router;
