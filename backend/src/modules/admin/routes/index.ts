import { Router } from 'express';
import { asyncHandler } from '../../../middleware/async-handler';
import { authenticate } from '../../../shared/auth/services/auth.guard';
import { adminLeadController } from '../controllers/lead.controller';

const router = Router();

router.get('/', authenticate, asyncHandler(adminLeadController.listLeads));

export default router;
