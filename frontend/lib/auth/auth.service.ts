import { apiClient } from "@/lib/api/client";
import { AUTH_ENDPOINTS } from "@/lib/api/endpoints";
import type {
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  RegisterResponse,
  VerifyEmailRequest,
  VerifyEmailResponse,
  ForgotPasswordRequest,
  ForgotPasswordResponse,
  ResetPasswordRequest,
  ResetPasswordResponse,
} from "./auth.types";

export const authService = {
  login: (payload: LoginRequest) =>
    apiClient.post<LoginResponse>(AUTH_ENDPOINTS.LOGIN, payload, { skipAuth: true }),

  register: (payload: RegisterRequest) =>
    apiClient.post<RegisterResponse>(AUTH_ENDPOINTS.REGISTER, payload, { skipAuth: true }),

  verifyEmail: (payload: VerifyEmailRequest) =>
    apiClient.post<VerifyEmailResponse>(AUTH_ENDPOINTS.VERIFY_EMAIL, payload, { skipAuth: true }),

  forgotPassword: (payload: ForgotPasswordRequest) =>
    apiClient.post<ForgotPasswordResponse>(AUTH_ENDPOINTS.FORGOT_PASSWORD, payload, {
      skipAuth: true,
    }),

  resetPassword: (payload: ResetPasswordRequest) =>
    apiClient.post<ResetPasswordResponse>(AUTH_ENDPOINTS.RESET_PASSWORD, payload, {
      skipAuth: true,
    }),
};
