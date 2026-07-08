import { Router } from 'express';
import { asyncHandler } from '../../../middleware/async-handler';
import { calendlyWebhookController } from '../controllers/calendly-webhook.controller';

const router = Router();

router.post('/', asyncHandler(calendlyWebhookController.handle));

export default router;
