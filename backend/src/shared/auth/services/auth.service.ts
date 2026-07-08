import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { UnauthorizedError, ConflictError } from '../../../errors/app-error';
import { env } from '../../../config/env';
import { prisma } from '../../../lib/prisma';
import { sendVerificationEmail, sendPasswordResetEmail } from '../../../lib/mailer';
import {
  type LoginInput,
  type RegisterResult,
  type LoginResult,
  type VerifyEmailResult,
} from '../models/auth.schema';
import { userRepository } from './user.repository';

export class AuthService {
  constructor(private readonly repository = userRepository) {}

  async register(data: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
  }): Promise<RegisterResult> {
    const existing = await this.repository.findByEmail(data.email);

    if (existing) {
      throw new ConflictError(`User with email '${data.email}' already exists`);
    }

    const hashed = await bcrypt.hash(data.password, 12);

    await this.repository.create({
      email: data.email,
      name: `${data.firstName} ${data.lastName}`.trim(),
      password: hashed,
    });

    const user = await this.repository.findByEmail(data.email);

    if (!user) {
      throw new Error('User creation failed unexpectedly.');
    }

    await this._sendVerificationOtp(user.id, user.email);

    return {
      message: 'Registration successful. Please check your email for a verification code.',
      email: user.email,
    };
  }

  async verifyEmail(email: string, otp: string): Promise<VerifyEmailResult> {
    const user = await this.repository.findByEmail(email);

    if (!user) {
      throw new UnauthorizedError('Invalid or expired OTP');
    }

    const record = await prisma.adminPasswordResetToken.findUnique({
      where: { userId: user.id },
    });

    if (
      !record ||
      record.purpose !== 'email-verification' ||
      record.used ||
      record.expiresAt < new Date() ||
      !(await bcrypt.compare(otp, record.otp))
    ) {
      throw new UnauthorizedError('Invalid or expired OTP');
    }

    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { activeFlag: true, isEmailVerified: true },
      }),
      prisma.adminPasswordResetToken.update({
        where: { userId: user.id },
        data: { used: true },
      }),
    ]);

    const token = this._signToken(user.id, user.email, env.JWT_EXPIRES_IN);

    return {
      token,
      expiresIn: env.JWT_EXPIRES_IN,
      user: { id: user.id, email: user.email, name: user.userName, isEmailVerified: true },
    };
  }

  async login(input: LoginInput): Promise<LoginResult> {
    const user = await this.repository.findByEmail(input.email);

    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const passwordMatches = user.password ? await bcrypt.compare(input.password, user.password) : false;

    if (!passwordMatches) {
      throw new UnauthorizedError('Invalid email or password');
    }

    if (!user.isEmailVerified) {
      throw new UnauthorizedError('Please verify your email address before logging in');
    }

    if (!user.activeFlag) {
      throw new UnauthorizedError('Account is deactivated');
    }

    const expiresIn = input.remember ? env.JWT_REMEMBER_EXPIRES_IN : env.JWT_EXPIRES_IN;
    const token = this._signToken(user.id, user.email, expiresIn);

    return {
      token,
      expiresIn,
      user: { id: user.id, email: user.email, name: user.userName, isEmailVerified: user.isEmailVerified },
    };
  }

  async forgotPassword(email: string): Promise<void> {
    const user = await this.repository.findByEmail(email);

    // Don't reveal whether email exists
    if (!user || !user.activeFlag) return;

    const otp = crypto.randomInt(100000, 999999).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
    const hashedOtp = await bcrypt.hash(otp, 12);

    await prisma.adminPasswordResetToken.upsert({
      where: { userId: user.id },
      create: { userId: user.id, otp: hashedOtp, expiresAt, purpose: 'password-reset' },
      update: { otp: hashedOtp, expiresAt, used: false, purpose: 'password-reset' },
    });

    await sendPasswordResetEmail(user.email, otp);
  }

  async resetPassword(email: string, otp: string, newPassword: string): Promise<void> {
    const user = await this.repository.findByEmail(email);

    if (!user || !user.activeFlag) {
      throw new UnauthorizedError('Invalid or expired OTP');
    }

    const record = await prisma.adminPasswordResetToken.findUnique({
      where: { userId: user.id },
    });

    if (
      !record ||
      record.purpose !== 'password-reset' ||
      record.used ||
      record.expiresAt < new Date() ||
      !(await bcrypt.compare(otp, record.otp))
    ) {
      throw new UnauthorizedError('Invalid or expired OTP');
    }

    const hashed = await bcrypt.hash(newPassword, 12);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { password: hashed },
      }),
      prisma.adminPasswordResetToken.update({
        where: { userId: user.id },
        data: { used: true },
      }),
    ]);
  }

  private async _sendVerificationOtp(userId: string, email: string): Promise<void> {
    const otp = crypto.randomInt(100000, 999999).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
    const hashedOtp = await bcrypt.hash(otp, 12);

    await prisma.adminPasswordResetToken.upsert({
      where: { userId },
      create: { userId, otp: hashedOtp, expiresAt, purpose: 'email-verification' },
      update: { otp: hashedOtp, expiresAt, used: false, purpose: 'email-verification' },
    });

    await sendVerificationEmail(email, otp);
  }

  private _signToken(userId: string, email: string, expiresIn: string): string {
    const signOptions: SignOptions = { expiresIn: expiresIn as SignOptions['expiresIn'] };
    return jwt.sign({ sub: userId, email }, env.JWT_SECRET, signOptions);
  }
}

export const authService = new AuthService();
