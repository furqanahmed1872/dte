import { Router } from 'express';
import { asyncHandler } from '../../../middleware/async-handler';
import { recallWebhookController } from '../controllers/recall-webhook.controller';

const router = Router();

router.post('/', asyncHandler(recallWebhookController.handle));

export default router;
