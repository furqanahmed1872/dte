import { Router } from 'express';
import { asyncHandler } from '../../../middleware/async-handler';
import { authenticate } from '../../../shared/auth/services/auth.guard';
import { articlePublishController } from '../controllers/article-publish.controller';

const router = Router();

router.get('/articles', authenticate, asyncHandler(articlePublishController.list));
router.get('/articles/:id', authenticate, asyncHandler(articlePublishController.getById));
router.post('/articles/:id/publish', authenticate, asyncHandler(articlePublishController.publish));

export default router;
