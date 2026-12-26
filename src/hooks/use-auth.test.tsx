import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

type AuthState = {
  user: null;
  token: string | null;
  isAuthenticated: boolean;
  setAuth: ReturnType<typeof vi.fn>;
  clearAuth: ReturnType<typeof vi.fn>;
};

const mocks = vi.hoisted(() => ({
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  push: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
  forgotPassword: vi.fn(),
  resetPassword: vi.fn(),
  onboard: vi.fn(),
  clearAuth: vi.fn(),
  setAuth: vi.fn(),
  resetTenantContext: vi.fn(),
  clearToken: vi.fn(),
  setToken: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: {
    success: mocks.toastSuccess,
    error: mocks.toastError,
    info: vi.fn(),
  },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mocks.push,
    replace: mocks.replace,
    refresh: mocks.refresh,
  }),
}));

vi.mock("@/store/auth-store", () => {
  const state: AuthState = {
    user: null,
    token: null,
    isAuthenticated: false,
    setAuth: mocks.setAuth,
    clearAuth: mocks.clearAuth,
  };
  return { useAuthStore: () => state };
});

vi.mock("@/store/app-store", () => ({
  useAppStore: {
    getState: () => ({ resetTenantContext: mocks.resetTenantContext }),
  },
}));

vi.mock("@/lib/api-client", () => ({
  apiClient: {
    clearToken: mocks.clearToken,
    setToken: mocks.setToken,
  },
}));

vi.mock("@/lib/subdomain-utils", () => ({
  getSubdomain: () => null,
}));

vi.mock("@/services/auth-service", () => ({
  authService: {
    login: mocks.login,
    register: vi.fn(),
    logout: mocks.logout,
    forgotPassword: mocks.forgotPassword,
    resetPassword: mocks.resetPassword,
    onboard: mocks.onboard,
  },
}));

vi.mock("@/services/organization-service", () => ({
  organizationService: { getMyOrganizations: vi.fn() },
}));

import {
  useAuth,
  useForgotPassword,
  useOnboard,
  useResetPassword,
} from "./use-auth";

function wrapper({ children }: { children: React.ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });
  return (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

describe("auth feedback", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows a login error inline without also toasting it", async () => {
    mocks.login.mockRejectedValue(new Error("Email or password is incorrect."));
    const { result } = renderHook(() => useAuth(), { wrapper });

    act(() => result.current.login({ email: "a@b.test", password: "wrong" }));

    await waitFor(() =>
      expect(result.current.loginError).toBe("Email or password is incorrect."),
    );
    expect(mocks.toastError).not.toHaveBeenCalled();
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
  });

  it("does not toast a successful logout over the sign-in page", async () => {
    mocks.logout.mockResolvedValue({});
    const { result } = renderHook(() => useAuth(), { wrapper });

    act(() => result.current.logout());

    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/auth/login"));
    expect(mocks.clearAuth).toHaveBeenCalled();
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
  });

  it("leaves password reset feedback to the page", async () => {
    mocks.forgotPassword.mockResolvedValue({});
    mocks.resetPassword.mockResolvedValue({});
    const forgot = renderHook(() => useForgotPassword(), { wrapper });
    const reset = renderHook(() => useResetPassword(), { wrapper });

    await act(async () => {
      await forgot.result.current.mutateAsync({ email: "a@b.test" });
      await reset.result.current.mutateAsync({
        email: "a@b.test",
        token: "token",
        password: "Password123!",
      });
    });

    expect(mocks.toastSuccess).not.toHaveBeenCalled();
    expect(mocks.toastError).not.toHaveBeenCalled();
  });

  it("does not toast onboarding before the destination renders", async () => {
    mocks.onboard.mockRejectedValue(new Error("Activation failed"));
    const { result } = renderHook(() => useOnboard("/staff/site-1"), {
      wrapper,
    });

    act(() => result.current.mutate({}));

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toBe("Activation failed");
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
    expect(mocks.toastError).not.toHaveBeenCalled();
  });
});
