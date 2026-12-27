import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import OnboardingPage from "./page";

const mocks = vi.hoisted(() => ({
  router: { replace: vi.fn(), push: vi.fn() },
  clearAuth: vi.fn(),
  setAuth: vi.fn(),
  setToken: vi.fn(),
  verifyToken: vi.fn(),
  onboard: vi.fn(),
  resetTenantContext: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => mocks.router,
  useSearchParams: () => new URLSearchParams("token=invite-token"),
}));

vi.mock("@/services/auth-service", () => ({
  authService: {
    verifyToken: mocks.verifyToken,
    onboardingLogin: vi.fn(),
  },
}));

vi.mock("@/lib/api-client", () => ({
  apiClient: { setToken: mocks.setToken },
}));

vi.mock("@/hooks/use-auth", () => ({
  useOnboard: () => ({
    mutate: mocks.onboard,
    isPending: false,
    isError: false,
    error: null,
  }),
}));

vi.mock("@/store/auth-store", () => {
  const state = {
    clearAuth: mocks.clearAuth,
    setAuth: mocks.setAuth,
  };
  return { useAuthStore: () => state };
});

vi.mock("@/store/app-store", () => ({
  useAppStore: {
    getState: () => ({ resetTenantContext: mocks.resetTenantContext }),
  },
}));

vi.mock("@/components/LogoFull", () => ({
  LogoFull: () => null,
}));

describe("employee invitation onboarding", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.verifyToken.mockResolvedValue({
      data: {
        organization: {
          id: "org-harbour",
          name: "Harbour Estate",
          slug: "harbour",
        },
        user: {
          id: "user-invited",
          email: "adaeze.okafor@example.test",
          first_name: "Adaeze",
          last_name: "Okafor",
          phone: "+2348010000101",
          address: null,
          onboarded: false,
          is_active: true,
        },
        party: null,
        admin: null,
        workspaces: [],
        site_workspaces: [],
        employee_workspaces: [
          {
            employee_id: "employee-1",
            employee_number: "SEC-001",
            status: "active",
            site: { id: "site-harbour", name: "Harbour Court" },
            roles: [
              { id: "role-1", name: "Security officer" },
              { id: "role-2", name: "Maintenance technician" },
            ],
            effective_permissions: [],
            maintenance_categories: [],
          },
        ],
      },
    });
  });

  it("names the inviting Organization, Site and employee roles before activation", async () => {
    render(<OnboardingPage />);

    expect(
      await screen.findByRole("heading", { name: "Your Profile" }),
    ).toBeVisible();
    const details = screen.getByRole("region", {
      name: "Invitation details",
    });
    expect(within(details).getByText("Harbour Estate")).toBeVisible();
    expect(within(details).getByText("Harbour Court")).toBeVisible();
    expect(
      within(details).getByText(
        "Security officer · Maintenance technician",
      ),
    ).toBeVisible();
    expect(within(details).queryByText("Not specified")).toBeNull();
  });

  it("labels the activation steps and marks the current step", async () => {
    render(<OnboardingPage />);

    const progress = await screen.findByRole("list", {
      name: "Account activation progress",
    });
    expect(progress).toHaveTextContent("Profile");
    expect(progress).toHaveTextContent("Security");
    expect(progress.querySelector('[aria-current="step"]')).toHaveTextContent(
      "Profile",
    );

    await waitFor(() =>
      expect(mocks.verifyToken).toHaveBeenCalledTimes(1),
    );
  });

  it("labels the control for returning to the profile step", async () => {
    render(<OnboardingPage />);

    await screen.findByRole("heading", { name: "Your Profile" });
    fireEvent.click(
      screen.getByRole("button", { name: /Continue to Security/ }),
    );
    expect(
      await screen.findByRole("button", {
        name: "Previous activation step",
      }),
    ).toBeVisible();
  });
});
