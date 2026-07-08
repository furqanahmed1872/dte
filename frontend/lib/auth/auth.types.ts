export interface User {
  id: string;
  roleId: string;
  roleName: string;
  email: string;
  name: string;
  isActive: boolean;
  isEmailVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuthTokenPayload {
  token: string;
  expiresIn: string;
  user: User;
}

// --- Request types ---

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}

export interface VerifyEmailRequest {
  email: string;
  otp: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  email: string;
  otp: string;
  password: string;
}

// --- Response types ---

export interface ApiSuccess<T> {
  success: true;
  data: T;
}

export interface ApiSuccessMessage {
  success: true;
  message: string;
}

export interface LoginResponse extends ApiSuccess<AuthTokenPayload> {}

export interface RegisterResponse
  extends ApiSuccess<{ message: string; email: string }> {}

export interface VerifyEmailResponse extends ApiSuccess<AuthTokenPayload> {}

export interface ForgotPasswordResponse extends ApiSuccessMessage {}

export interface ResetPasswordResponse extends ApiSuccessMessage {}

// --- Auth state ---

export interface AuthState {
  user: User | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
}

export type AuthAction =
  | { type: "AUTH_START" }
  | { type: "AUTH_SUCCESS"; payload: { user: User; accessToken: string } }
  | { type: "AUTH_ERROR"; payload: string }
  | { type: "AUTH_LOGOUT" }
  | { type: "RESTORE_SESSION"; payload: { user: User; accessToken: string } }
  | { type: "CLEAR_ERROR" };
