import { Router } from 'express';
import { asyncHandler } from '../../../middleware/async-handler';
import { validate } from '../../../middleware/validate.middleware';
import {
  registerSchema,
  loginSchema,
  verifyEmailSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from '../models/auth.schema';
import { authController } from '../controllers/auth.controller';

const router = Router();

router.post('/register', validate(registerSchema, 'body'), asyncHandler(authController.register));
router.post('/verify-email', validate(verifyEmailSchema, 'body'), asyncHandler(authController.verifyEmail));
router.post('/login', validate(loginSchema, 'body'), asyncHandler(authController.login));
router.post('/forgot-password', validate(forgotPasswordSchema, 'body'), asyncHandler(authController.forgotPassword));
router.post('/reset-password', validate(resetPasswordSchema, 'body'), asyncHandler(authController.resetPassword));

export default router;
