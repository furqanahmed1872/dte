import { Router } from 'express';
import { asyncHandler } from '../../../middleware/async-handler';
import { healthController } from '../controllers/health.controller';

const router = Router();

router.get('/', asyncHandler(healthController.getHealth));

export default router;
