import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { authService } from "@/services/auth-service";
import { organizationService } from "@/services/organization-service";
import { useAuthStore } from "@/store/auth-store";
import { useAppStore } from "@/store/app-store";
import { apiClient } from "@/lib/api-client";
import { resolvePostAuthDestination } from "@/lib/post-auth-routing";
import { getSubdomain } from "@/lib/subdomain-utils";
import {
  LoginRequest,
  RegisterRequest,
  UserProfile,
  DashboardSelect,
  CurrentUserContext,
  ForgotPasswordRequest,
  ResetPasswordRequest,
  AuthResponse,
  User,
} from "@/types";
import { toast } from "sonner";
import { parseApiError } from "@/lib/error-utils";
import { storeOAuthState } from "@/lib/oauth-state";

function getRedirectFromQuery(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get("redirect_to");
    if (!raw) return null;

    if (/^https?:\/\//i.test(raw)) {
      const parsed = new URL(raw);
      if (parsed.origin !== window.location.origin) {
        return null;
      }
      return parsed.pathname + parsed.search + parsed.hash;
    }

    return raw.startsWith("/") ? raw : null;
  } catch {
    return null;
  }
}

function clearRedirectQueryParam() {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  url.searchParams.delete("redirect_to");
  const sanitized = url.pathname + (url.search || "") + (url.hash || "");
  window.history.replaceState(null, "", sanitized);
}

export function useAuth() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, token, isAuthenticated, setAuth, clearAuth } = useAuthStore();

  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginFieldErrors, setLoginFieldErrors] = useState<
    Record<string, string>
  >({});
  const [registerError, setRegisterError] = useState<string | null>(null);
  const [registerFieldErrors, setRegisterFieldErrors] = useState<
    Record<string, string>
  >({});

  const loginMutation = useMutation({
    mutationFn: authService.login,
    onMutate: () => {
      setLoginError(null);
      setLoginFieldErrors({});
    },
    onSuccess: async (response) => {
      const { user, token } = response.data;

      useAppStore.getState().resetTenantContext();
      setAuth(user, token);
      toast.success("Login successful!");
      setLoginError(null);
      setLoginFieldErrors({});

      const redirectTarget = getRedirectFromQuery();
      const tenantSlug = getSubdomain();

      if (tenantSlug) {
        if (redirectTarget) {
          clearRedirectQueryParam();
        }
        router.refresh();
        router.replace(redirectTarget || "/");
        return;
      }

      try {
        const organizations = await organizationService.getMyOrganizations();
        if (redirectTarget) {
          clearRedirectQueryParam();
          router.refresh();
          router.replace(redirectTarget);
          return;
        }
        const destination = resolvePostAuthDestination(organizations.data);
        router.refresh();
        router.replace(destination);
      } catch {
        router.replace("/organizations");
      }
    },
    onError: (error: any) => {
      const parsedError = parseApiError(error);
      setLoginError(parsedError.message);
      setLoginFieldErrors(parsedError.fieldErrors);
      toast.error(parsedError.message);
    },
  });

  const registerMutation = useMutation({
    mutationFn: authService.register,
    onMutate: () => {
      setRegisterError(null);
      setRegisterFieldErrors({});
    },
    onSuccess: (response) => {
      const { user, token } = response.data;

      useAppStore.getState().resetTenantContext();
      setAuth(user, token);

      toast.success("Registration successful!");
      setRegisterError(null);
      setRegisterFieldErrors({});

      router.replace("/organizations");
    },
    onError: (error: any) => {
      const parsedError = parseApiError(error);
      setRegisterError(parsedError.message);
      setRegisterFieldErrors(parsedError.fieldErrors);
      toast.error(parsedError.message);
    },
  });

  const logoutMutation = useMutation({
    mutationFn: authService.logout,
    onSuccess: () => {
      clearAuth();
      apiClient.clearToken();
      queryClient.clear();
      if (typeof window !== "undefined") {
        localStorage.removeItem("vms_admin_profile");
      }
      toast.success("Logged out successfully");
      router.push("/auth/login");
    },
    onError: () => {
      // Still clear local state even if server logout fails
      clearAuth();
      apiClient.clearToken();
      queryClient.clear();
      if (typeof window !== "undefined") {
        localStorage.removeItem("vms_admin_profile");
      }
      router.push("/auth/login");
    },
  });

  const login = (data: LoginRequest) => loginMutation.mutate(data);
  const register = (data: RegisterRequest) => registerMutation.mutate(data);
  const logout = () => logoutMutation.mutate();

  return {
    user,
    token,
    isAuthenticated,
    login,
    register,
    logout,
    isLoggingIn: loginMutation.isPending,
    isRegistering: registerMutation.isPending,
    isLoggingOut: logoutMutation.isPending,
    loginError,
    loginFieldErrors,
    registerError,
    registerFieldErrors,
    clearAuthErrors: () => {
      setLoginError(null);
      setLoginFieldErrors({});
      setRegisterError(null);
      setRegisterFieldErrors({});
    },
  };
}

export function useProfile() {
  const { setAuth, token } = useAuthStore();
  return useQuery<AuthResponse["user"]>({
    queryKey: ["auth", "profile"],
    queryFn: async () => {
      const response = await authService.getUser();
      const user = response.data;
      if (user && token) {
        setAuth(user, token);
      }
      return user;
    },
    enabled: !!token,
  });
}

export function useVerifyToken() {
  const { isAuthenticated, _hasHydrated, token, user } = useAuthStore();
  const organization = useAppStore((state) => state.organization);

  return useQuery<CurrentUserContext>({
    queryKey: ["auth", "verify", organization?.id, user?.id],
    staleTime: 0,
    refetchOnMount: "always",
    queryFn: async () => {
      const response = await authService.verifyToken();
      return response.data;
    },
    enabled: _hasHydrated && (isAuthenticated || !!token),
  });
}

export function useForgotPassword() {
  return useMutation({
    mutationFn: (data: ForgotPasswordRequest) =>
      authService.forgotPassword(data),
    onSuccess: () => {
      toast.success(
        "If an account exists for that email, a reset link has been sent.",
      );
    },
    onError: (error: any) => {
      const parsedError = parseApiError(error);
      toast.error(parsedError.message || "Unable to send reset link");
    },
  });
}

export function useResetPassword(onSuccess?: () => void) {
  return useMutation({
    mutationFn: (data: ResetPasswordRequest) => authService.resetPassword(data),
    onSuccess: () => {
      toast.success("Password reset successfully. Please log in.");
      onSuccess?.();
    },
    onError: (error: any) => {
      const parsedError = parseApiError(error);
      toast.error(parsedError.message || "Unable to reset password");
    },
  });
}

export function useOnboard(redirectTo?: string) {
  const router = useRouter();
  const { setAuth } = useAuthStore();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: any) => authService.onboard(data),
    onSuccess: (response) => {
      const { user, token } = response.data;
      setAuth(user, token);
      apiClient.setToken(token);
      queryClient.invalidateQueries({ queryKey: ["resident", "me"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard", "select"] });

      toast.success("Onboarding complete! Welcome.");
      router.push(redirectTo || "/");
    },
    onError: (error: any) => {
      const parsedError = parseApiError(error);
      toast.error(parsedError.message || "Failed to complete onboarding");
    },
  });
}

export function useSocialLogin() {
  return useMutation({
    mutationFn: (provider: string) => authService.getSocialLoginUrl(provider),
    onSuccess: (response, provider) => {
      const { url } = response.data;
      if (url) {
        const state = new URL(url).searchParams.get("state");
        if (!state) {
          toast.error(
            "Could not verify the Google sign-in request. Please retry.",
          );
          return;
        }
        if (!storeOAuthState(provider, state)) {
          toast.error("This browser could not start secure Google sign-in.");
          return;
        }
        window.location.href = url;
      }
    },
    onError: (error: any) => {
      const parsedError = parseApiError(error);
      toast.error(parsedError.message || "Failed to initialize social login");
    },
  });
}

export function useSocialCallback() {
  const router = useRouter();
  const { setAuth } = useAuthStore();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      provider,
      code,
      state,
    }: {
      provider: string;
      code: string;
      state: string;
    }) => authService.socialCallback(provider, code, state),
    onSuccess: (response) => {
      const { user, token } = response.data;
      setAuth(user, token);
      apiClient.setToken(token);
      queryClient.invalidateQueries({ queryKey: ["auth", "profile"] });

      toast.success("Login successful!");
      router.replace("/");
    },
    onError: (error: any) => {
      const parsedError = parseApiError(error);
      toast.error(parsedError.message || "Social login failed");
      router.replace("/auth/login");
    },
  });
}

export function useResendVerification() {
  return useMutation({
    mutationFn: () => authService.resendVerification(),
    onSuccess: (response) => {
      toast.success(response.message || "Verification email sent!");
    },
    onError: (error: any) => {
      const parsedError = parseApiError(error);
      toast.error(parsedError.message || "Failed to resend verification email");
    },
  });
}

export function useVerifyEmail() {
  return useMutation({
    mutationFn: ({ token }: { token: string }) =>
      authService.verifyEmail(token),
    onSuccess: (response) => {
      toast.success(response.message || "Email verified successfully!");
    },
    onError: (error: any) => {
      const parsedError = parseApiError(error);
      toast.error(parsedError.message || "Failed to verify email");
    },
  });
}
