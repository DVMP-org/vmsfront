import { apiClient } from "@/lib/api-client";
import {
  LoginRequest,
  RegisterRequest,
  AuthResponse,
  ApiResponse,
  DashboardSelect,
  CurrentUserContext,
  ForgotPasswordRequest,
  ResetPasswordRequest,
  User,
} from "@/types";

export const authService = {
  async login(data: LoginRequest): Promise<ApiResponse<AuthResponse>> {
    return apiClient.post("/auth/login", data);
  },

  async register(data: RegisterRequest): Promise<ApiResponse<AuthResponse>> {
    return apiClient.post("/auth/register", data);
  },

  async logout(): Promise<void> {
    return apiClient.post("/auth/logout");
  },

  async verifyToken(): Promise<ApiResponse<CurrentUserContext>> {
    return apiClient.get("/auth/verify");
  },

  async getUser(): Promise<ApiResponse<AuthResponse["user"]>> {
    const response =
      await apiClient.get<ApiResponse<{ user: AuthResponse["user"] }>>(
        "/user/me",
      );
    return { ...response, data: response.data.user };
  },

  async updateProfile(
    data: Partial<RegisterRequest>,
  ): Promise<ApiResponse<AuthResponse["user"]>> {
    return apiClient.patch("/user/update-profile", data);
  },

  async forgotPassword(
    data: ForgotPasswordRequest,
  ): Promise<ApiResponse<{ ok: boolean; message: string }>> {
    return apiClient.post("/auth/forgot-password", data);
  },

  async resetPassword(
    data: ResetPasswordRequest,
  ): Promise<ApiResponse<{ ok: boolean; message: string }>> {
    return apiClient.post("/auth/reset-password", data);
  },

  async onboard(data: any): Promise<ApiResponse<AuthResponse>> {
    return apiClient.post("/auth/onboard", data);
  },
  async onboardingLogin(token: string): Promise<ApiResponse<AuthResponse>> {
    return apiClient.post("/auth/onboarding", { token });
  },
  async resendVerification(): Promise<ApiResponse<{ message: string }>> {
    return apiClient.post("/auth/resend/email/verify");
  },
  async verifyEmail(token: string): Promise<ApiResponse<{ message: string }>> {
    return apiClient.get("/auth/verify-email", { params: { token } });
  },
  async getSocialLoginUrl(
    provider: string,
  ): Promise<ApiResponse<{ url: string }>> {
    return apiClient.post(`/auth/social/${provider}/login`);
  },
  async socialCallback(
    provider: string,
    code: string,
    state: string,
  ): Promise<ApiResponse<AuthResponse>> {
    return apiClient.post(`/auth/social/${provider}/callback`, { code, state });
  },
};
