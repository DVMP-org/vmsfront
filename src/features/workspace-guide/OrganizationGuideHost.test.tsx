import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  pathname: "/organization",
  userId: "user-1" as string | null,
  organization: {
    id: "org-1",
    name: "Harbour Group",
    slug: "harbour-group",
  } as { id: string; name: string; slug: string } | null,
  activation: vi.fn(),
  sites: vi.fn(),
  catalog: vi.fn(),
  preferenceGet: vi.fn(),
  preferenceSet: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => m.pathname,
}));
vi.mock("@/hooks/use-organization", () => ({
  useCurrentOrganization: () => ({ organization: m.organization }),
}));
vi.mock("@/store/auth-store", () => ({
  useAuthStore: (
    selector: (state: { user: { id: string } | null }) => unknown,
  ) => selector({ user: m.userId ? { id: m.userId } : null }),
}));
vi.mock("@/features/organization-workspace/queries", () => ({
  useOrganizationActivation: m.activation,
  useOrganizationSites: m.sites,
}));
vi.mock("@/features/organization-onboarding/queries", () => ({
  useUseCaseCatalog: m.catalog,
}));
vi.mock("@/features/user-preferences/api", () => ({
  getUserPreference: m.preferenceGet,
  setUserPreference: m.preferenceSet,
}));

import { WORKSPACE_GUIDE_PREFERENCE_KEY } from "./state";
import { useWorkspaceGuideUi } from "./store";
import { OrganizationGuideHost } from "./OrganizationGuideHost";

const ACTIVATION = {
  organization_id: "org-1",
  organization_slug: "harbour-group",
  completed: 1,
  total: 3,
  next_step: "place",
  milestones: [
    { key: "site", complete: true, count: 1, first_at: "2027-01-01T09:00:00Z" },
    { key: "place", complete: false, count: 0, first_at: null },
    { key: "manager", complete: false, count: 0, first_at: null },
  ],
};

const SITES = [{ use_case: "residential" }];

function storedPreference(value: unknown) {
  return { key: WORKSPACE_GUIDE_PREFERENCE_KEY, exists: value !== null, value };
}

function mount() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const tree = () => (
    <QueryClientProvider client={client}>
      <OrganizationGuideHost />
    </QueryClientProvider>
  );
  const view = render(tree());
  return { view, rerender: () => view.rerender(tree()) };
}

beforeEach(() => {
  m.pathname = "/organization";
  m.userId = "user-1";
  m.organization = { id: "org-1", name: "Harbour Group", slug: "harbour-group" };
  m.activation.mockReset().mockReturnValue({ data: ACTIVATION });
  m.sites.mockReset().mockReturnValue({ data: SITES });
  m.catalog.mockReset().mockReturnValue({ data: null });
  m.preferenceGet.mockReset().mockResolvedValue(storedPreference(null));
  m.preferenceSet
    .mockReset()
    .mockImplementation(async (key: string, value: unknown) => ({
      key,
      exists: true,
      value,
    }));
  useWorkspaceGuideUi.setState({ requestedKey: null });
});

describe("OrganizationGuideHost", () => {
  it("opens on the organization home with real milestones and capabilities", async () => {
    mount();

    expect(await screen.findByRole("dialog")).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Set up Harbour Group" }),
    ).toBeVisible();
    expect(
      screen.getByText(
        "Three quick steps, then you can run day-to-day operations.",
      ),
    ).toBeVisible();
    expect(screen.getByText("Create your first Site")).toBeVisible();
    expect(m.preferenceGet).toHaveBeenCalledWith(
      WORKSPACE_GUIDE_PREFERENCE_KEY,
    );
    expect(m.activation).toHaveBeenCalledWith("harbour-group", {
      enabled: true,
    });
    expect(m.sites).toHaveBeenCalledWith("harbour-group", { enabled: true });
    expect(m.catalog).toHaveBeenCalledWith(true);

    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    expect(
      screen.getByRole("heading", { name: "What you can do in Harbour Group" }),
    ).toBeVisible();
    expect(screen.getByText("Sites, buildings and units")).toBeVisible();
  });

  it("does not load guide data until it opens", async () => {
    m.pathname = "/organization/sites";
    const { rerender } = mount();

    await waitFor(() => expect(m.preferenceGet).toHaveBeenCalled());
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(m.activation).toHaveBeenCalledWith("harbour-group", {
      enabled: false,
    });
    expect(m.sites).toHaveBeenCalledWith("harbour-group", { enabled: false });
    expect(m.catalog).toHaveBeenCalledWith(false);

    m.pathname = "/organization";
    rerender();
    expect(await screen.findByRole("dialog")).toBeVisible();
  });

  it("saves the dismissal under the organization key and resumes", async () => {
    mount();
    await screen.findByRole("dialog");

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByRole("button", { name: "Skip guide" }));

    await waitFor(() =>
      expect(m.preferenceSet).toHaveBeenCalledWith(
        WORKSPACE_GUIDE_PREFERENCE_KEY,
        {
          "organization:harbour-group": {
            dismissedAt: expect.any(String),
            lastStep: 1,
          },
        },
      ),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    act(() => {
      useWorkspaceGuideUi.getState().requestOpen("organization:harbour-group");
    });
    expect(await screen.findByRole("dialog")).toBeVisible();
    expect(screen.getByText("Step 2 of 3")).toBeVisible();
  });

  it("saves completion when the guide is finished", async () => {
    mount();
    await screen.findByRole("dialog");

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByRole("button", { name: "Done" }));

    await waitFor(() =>
      expect(m.preferenceSet).toHaveBeenCalledWith(
        WORKSPACE_GUIDE_PREFERENCE_KEY,
        {
          "organization:harbour-group": { completedAt: expect.any(String) },
        },
      ),
    );
  });

  it("does not reopen for a user who already dismissed the organization", async () => {
    m.preferenceGet.mockResolvedValue(
      storedPreference({
        "organization:harbour-group": {
          dismissedAt: "2027-01-01T10:00:00Z",
        },
      }),
    );
    mount();

    await waitFor(() => expect(m.preferenceGet).toHaveBeenCalled());
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("reopens a completed guide from the first step even with a saved step", async () => {
    m.preferenceGet.mockResolvedValue(
      storedPreference({
        "organization:harbour-group": {
          completedAt: "2027-01-01T10:00:00Z",
          lastStep: 1,
        },
      }),
    );
    mount();

    await waitFor(() => expect(m.preferenceGet).toHaveBeenCalled());
    expect(screen.queryByRole("dialog")).toBeNull();

    act(() => {
      useWorkspaceGuideUi.getState().requestOpen("organization:harbour-group");
    });
    expect(
      await screen.findByRole("dialog", {
        name: "Set up Harbour Group",
      }),
    ).toBeVisible();
    expect(screen.getByText("Step 1 of 3")).toBeVisible();
  });

  it("renders nothing for a different organization's preference key", async () => {
    m.preferenceGet.mockResolvedValue(
      storedPreference({
        "site:site-1": { dismissedAt: "2027-01-01T10:00:00Z" },
      }),
    );
    mount();

    expect(await screen.findByRole("dialog")).toBeVisible();
  });
});
