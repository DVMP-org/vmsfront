import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  pathname: "/organizations/create",
  userId: "user-1" as string | null,
  preferenceGet: vi.fn(),
  preferenceSet: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => m.pathname,
}));
vi.mock("@/store/auth-store", () => ({
  useAuthStore: (
    selector: (state: { user: { id: string } | null }) => unknown,
  ) => selector({ user: m.userId ? { id: m.userId } : null }),
}));
vi.mock("@/features/user-preferences/api", () => ({
  getUserPreference: m.preferenceGet,
  setUserPreference: m.preferenceSet,
}));

import { WORKSPACE_GUIDE_PREFERENCE_KEY } from "./state";
import { useWorkspaceGuideUi } from "./store";
import { OrganizationOnboardingGuideHost } from "./OrganizationOnboardingGuideHost";

function storedPreference(value: unknown) {
  return { key: WORKSPACE_GUIDE_PREFERENCE_KEY, exists: value !== null, value };
}

function mount() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const tree = () => (
    <QueryClientProvider client={client}>
      <OrganizationOnboardingGuideHost />
    </QueryClientProvider>
  );
  const view = render(tree());
  return { view, rerender: () => view.rerender(tree()) };
}

beforeEach(() => {
  m.pathname = "/organizations/create";
  m.userId = "user-1";
  m.preferenceGet.mockReset().mockResolvedValue(storedPreference(null));
  m.preferenceSet.mockReset().mockImplementation(
    async (key: string, value: unknown) => ({
      key,
      exists: true,
      value,
    }),
  );
  useWorkspaceGuideUi.setState({ requestedKey: null, pageGuideRequest: null });
});

describe("OrganizationOnboardingGuideHost", () => {
  it("auto-opens the organization step and saves a skip", async () => {
    mount();

    expect(
      await screen.findByRole("dialog", {
        name: /Create organization.*Follow three setup steps/,
      }),
    ).toBeVisible();
    expect(screen.getByText("Step 1 of 3")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: /Next/ }));
    expect(
      screen.getByRole("dialog", {
        name: /Create organization.*Name the organization and workspace URL/,
      }),
    ).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Skip guide" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() =>
      expect(m.preferenceSet).toHaveBeenLastCalledWith(
        WORKSPACE_GUIDE_PREFERENCE_KEY,
        {
          "onboarding:organization": {
            dismissedAt: expect.any(String),
            lastStep: 1,
          },
        },
      ),
    );
  });

  it("opens the plan guide once and replays a finished guide from step one", async () => {
    m.preferenceGet.mockResolvedValue(
      storedPreference({
        "onboarding:plan": { completedAt: "2027-01-01T10:00:00Z" },
      }),
    );
    m.pathname = "/plans";
    mount();

    await waitFor(() => expect(m.preferenceGet).toHaveBeenCalled());
    expect(screen.queryByRole("dialog")).toBeNull();

    act(() => {
      useWorkspaceGuideUi
        .getState()
        .requestPageGuide("/plans?setup=first-site", { auto: false });
    });
    expect(
      await screen.findByRole("dialog", {
        name: /Choose a plan.*Pick the organization-wide plan/,
      }),
    ).toBeVisible();
    expect(screen.getByText("Step 1 of 3")).toBeVisible();
  });

  it("auto-opens the first-Site guide after navigating from the plan step", async () => {
    m.pathname = "/plans";
    m.preferenceGet.mockResolvedValue(
      storedPreference({
        "onboarding:plan": { dismissedAt: "2027-01-01T10:00:00Z" },
      }),
    );
    const { rerender } = mount();

    await waitFor(() => expect(m.preferenceGet).toHaveBeenCalled());
    expect(screen.queryByRole("dialog")).toBeNull();

    m.pathname = "/setup/first-site";
    rerender();

    expect(
      await screen.findByRole("dialog", {
        name: /First Site.*Finish with the first Site/,
      }),
    ).toBeVisible();
    expect(screen.getByText("Step 1 of 5")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /Next/ }));
    expect(
      screen.getByRole("dialog", {
        name: /First Site.*Name and locate the Site/,
      }),
    ).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /Next/ }));
    fireEvent.click(screen.getByRole("button", { name: /Next/ }));
    expect(
      screen.getByRole("dialog", {
        name: /First Site.*Add the first Site administrator/,
      }),
    ).toBeVisible();
    expect(screen.getByText("Step 4 of 5")).toBeVisible();
  });

  it("persists the current step when navigation unmounts the guide", async () => {
    const { view } = mount();
    await screen.findByRole("dialog", {
      name: /Create organization.*Follow three setup steps/,
    });

    fireEvent.click(screen.getByRole("button", { name: /Next/ }));
    view.unmount();

    await waitFor(() =>
      expect(m.preferenceSet).toHaveBeenLastCalledWith(
        WORKSPACE_GUIDE_PREFERENCE_KEY,
        { "onboarding:organization": { lastStep: 1 } },
      ),
    );
  });

  it("marks the onboarding guide complete when leaving the final step", async () => {
    m.pathname = "/setup/first-site";
    const { view } = mount();
    await screen.findByRole("dialog", {
      name: /First Site.*Finish with the first Site/,
    });

    for (let index = 0; index < 4; index += 1) {
      fireEvent.click(screen.getByRole("button", { name: /Next/ }));
    }
    expect(
      screen.getByRole("dialog", { name: /First Site.*Create the Site/ }),
    ).toBeVisible();
    view.unmount();

    await waitFor(() =>
      expect(m.preferenceSet).toHaveBeenLastCalledWith(
        WORKSPACE_GUIDE_PREFERENCE_KEY,
        {
          "onboarding:first-site": {
            completedAt: expect.any(String),
            lastStep: 0,
          },
        },
      ),
    );
  });

  it("does not open organization-step guides without a signed-in user", async () => {
    m.userId = null;
    mount();

    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(m.preferenceGet).not.toHaveBeenCalled();
  });
});
