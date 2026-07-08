import { Router } from 'express';
import { asyncHandler } from '../../../middleware/async-handler';
import { authenticate } from '../../../shared/auth/services/auth.guard';
import { calendlyBookingController } from '../controllers/calendly-booking.controller';

const router = Router();

router.get('/', authenticate, asyncHandler(calendlyBookingController.listBookings));
router.get('/:id', authenticate, asyncHandler(calendlyBookingController.getBookingById));
router.post('/:id/summary', authenticate, asyncHandler(calendlyBookingController.regenerateSummary));

export default router;
