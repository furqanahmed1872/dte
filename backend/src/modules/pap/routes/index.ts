import { Router } from 'express';
import { asyncHandler } from '../../../middleware/async-handler';
import { validate } from '../../../middleware/validate.middleware';
import { createLeadSchema } from '../models/lead.schema';
import { papLeadController } from '../controllers/lead.controller';

const router = Router();

router.post('/', validate(createLeadSchema, 'body'), asyncHandler(papLeadController.createLead));

export default router;
