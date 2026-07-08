import { type Request, type Response } from 'express';
import { authService } from '../services/auth.service';
import {
  type RegisterInput,
  type LoginInput,
  type VerifyEmailInput,
  type ForgotPasswordInput,
  type ResetPasswordInput,
} from '../models/auth.schema';

export class AuthController {
  constructor(private readonly service = authService) {}

  register = async (req: Request, res: Response): Promise<void> => {
    const input = req.body as RegisterInput;
    const result = await this.service.register({
      firstName: input.firstName,
      lastName: input.lastName,
      email: input.email,
      password: input.password,
    });

    res.status(201).json({ success: true, data: result });
  };

  verifyEmail = async (req: Request, res: Response): Promise<void> => {
    const { email, otp } = req.body as VerifyEmailInput;
    const result = await this.service.verifyEmail(email, otp);

    res.status(200).json({ success: true, data: result });
  };

  login = async (req: Request, res: Response): Promise<void> => {
    const input = req.body as LoginInput;
    const result = await this.service.login(input);

    res.status(200).json({ success: true, data: result });
  };

  forgotPassword = async (req: Request, res: Response): Promise<void> => {
    const { email } = req.body as ForgotPasswordInput;
    await this.service.forgotPassword(email);

    res.status(200).json({
      success: true,
      message: 'If that email is registered, an OTP has been sent.',
    });
  };

  resetPassword = async (req: Request, res: Response): Promise<void> => {
    const { email, otp, password } = req.body as ResetPasswordInput;
    await this.service.resetPassword(email, otp, password);

    res.status(200).json({
      success: true,
      message: 'Password has been reset successfully.',
    });
  };
}

export const authController = new AuthController();
