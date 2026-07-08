import { Router } from 'express';
import { asyncHandler } from '../../../middleware/async-handler';
import { blogPublicController } from '../controllers/blog-public.controller';
import { papBlogReadGuard } from '../middleware/pap-blog-read.guard';

const router = Router();

/** Website-facing published blog JSON (`lib/data/blog.ts` shape). Images use public S3 URLs. */
router.get('/blogs', papBlogReadGuard, asyncHandler(blogPublicController.list));
router.get('/blogs/:idOrSlug', papBlogReadGuard, asyncHandler(blogPublicController.getByIdOrSlug));

export default router;
