import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  pathname: "/admin/places",
  userId: "user-1" as string | null,
  workspace: {
    data: null as unknown,
    isPending: false,
    isError: false,
  },
  preferenceGet: vi.fn(),
  preferenceSet: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => m.pathname,
}));
vi.mock("@/features/context/use-workspace-context", () => ({
  useWorkspaceContext: () => m.workspace,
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
import { WorkspacePageGuideHost } from "./WorkspacePageGuideHost";

function siteContext(overrides: { isAdministrator?: boolean } = {}) {
  const site = {
    id: "site-1",
    name: "Hillcrest Site",
    slug: "hillcrest",
    use_case: "residential" as const,
    parent_site_id: null,
  };
  return {
    contract_version: "vmscore.context/v2",
    organization_id: "org-1",
    effective_use_case: "residential",
    site_id: "site-1",
    site_timezone: "Africa/Lagos",
    place_id: null,
    context_scope: "administration",
    modules: ["properties", "people"],
    module_groups: [],
    module_details: [
      {
        key: "properties",
        label: "Property management",
        description: "Properties, buildings, floors and units or spaces.",
      },
      {
        key: "people",
        label: "Parties & roles",
        description: "Owners, managers, tenants, residents, staff and guests.",
      },
    ],
    active_plugins: [],
    assistant: { available: false },
    management: {
      mode: "local",
      management_required: true,
      is_administrator: overrides.isAdministrator ?? true,
      site_admin_id: "sa-1",
      selected_site: site,
      authoritative_site: site,
      administrators: [],
      roles: [
        {
          id: "role-1",
          name: "Site administrator",
          code: "site_admin",
          permissions: ["*"],
        },
      ],
      effective_permissions: [],
    },
  };
}

function storedPreference(value: unknown) {
  return { key: WORKSPACE_GUIDE_PREFERENCE_KEY, exists: value !== null, value };
}

function mount() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const tree = () => (
    <QueryClientProvider client={client}>
      <WorkspacePageGuideHost />
    </QueryClientProvider>
  );
  const view = render(tree());
  return { view, rerender: () => view.rerender(tree()) };
}

beforeEach(() => {
  m.pathname = "/admin/places";
  m.userId = "user-1";
  m.workspace.data = siteContext();
  m.workspace.isPending = false;
  m.workspace.isError = false;
  m.preferenceGet.mockReset().mockResolvedValue(storedPreference(null));
  m.preferenceSet.mockReset().mockImplementation(
    async (key: string, value: unknown) => ({
      key,
      exists: true,
      value,
    }),
  );
  useWorkspaceGuideUi.setState({
    requestedKey: null,
    pageGuideRequest: null,
  });
});

describe("WorkspacePageGuideHost", () => {
  it("opens on its page, walks the steps and saves a skip", async () => {
    mount();
    await waitFor(() => expect(m.preferenceGet).toHaveBeenCalled());
    expect(screen.queryByRole("dialog")).toBeNull();

    act(() => {
      useWorkspaceGuideUi
        .getState()
        .requestPageGuide("/admin/places?site_id=site-1", { auto: true });
    });
    expect(
      await screen.findByRole("dialog", {
        name: /Residencies & units.*Start with the unit directory/,
      }),
    ).toBeVisible();
    expect(screen.getByText("Step 1 of 5")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: /Next/ }));
    expect(
      screen.getByRole("dialog", { name: /Residencies & units.*Add a residence or unit/ }),
    ).toBeVisible();
    expect(screen.getByText("Step 2 of 5")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "Skip guide" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() =>
      expect(m.preferenceSet).toHaveBeenLastCalledWith(
        WORKSPACE_GUIDE_PREFERENCE_KEY,
        {
          "site:site-1:module:properties": {
            dismissedAt: expect.any(String),
            lastStep: 1,
          },
        },
      ),
    );
  });

  it("opens directly at the create step for onboarding requests", async () => {
    mount();
    await waitFor(() => expect(m.preferenceGet).toHaveBeenCalled());

    act(() => {
      useWorkspaceGuideUi
        .getState()
        .requestPageGuide("/admin/places?site_id=site-1", {
          auto: false,
          startAt: "create",
        });
    });
    expect(
      await screen.findByRole("dialog", {
        name: /Residencies & units.*Add a residence or unit/,
      }),
    ).toBeVisible();
    expect(screen.getByText("Step 2 of 5")).toBeVisible();
    expect(useWorkspaceGuideUi.getState().pageGuideRequest).toBeNull();
  });

  it("waits until navigation reaches the requested page", async () => {
    m.pathname = "/admin";
    const { rerender } = mount();
    await waitFor(() => expect(m.preferenceGet).toHaveBeenCalled());

    act(() => {
      useWorkspaceGuideUi
        .getState()
        .requestPageGuide("/admin/places?site_id=site-1", { auto: true });
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(useWorkspaceGuideUi.getState().pageGuideRequest).not.toBeNull();

    m.pathname = "/admin/places";
    rerender();
    expect(
      await screen.findByRole("dialog", {
        name: /Residencies & units.*Start with the unit directory/,
      }),
    ).toBeVisible();
    expect(useWorkspaceGuideUi.getState().pageGuideRequest).toBeNull();
  });

  it("does not auto-open a finished guide but replays it manually from step one", async () => {
    m.preferenceGet.mockResolvedValue(
      storedPreference({
        "site:site-1:module:properties": {
          completedAt: "2027-01-01T10:00:00Z",
        },
      }),
    );
    mount();
    await waitFor(() => expect(m.preferenceGet).toHaveBeenCalled());

    act(() => {
      useWorkspaceGuideUi
        .getState()
        .requestPageGuide("/admin/places", { auto: true });
    });
    await waitFor(() =>
      expect(useWorkspaceGuideUi.getState().pageGuideRequest).toBeNull(),
    );
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByRole("dialog")).toBeNull();

    act(() => {
      useWorkspaceGuideUi.getState().requestPageGuide("/admin/places");
    });
    expect(
      await screen.findByRole("dialog", {
        name: /Residencies & units.*Start with the unit directory/,
      }),
    ).toBeVisible();
    expect(screen.getByText("Step 1 of 5")).toBeVisible();
  });

  it("resumes a dismissed guide manually and saves completion", async () => {
    m.preferenceGet.mockResolvedValue(
      storedPreference({
        "site:site-1:module:properties": {
          dismissedAt: "2027-01-01T10:00:00Z",
          lastStep: 1,
        },
      }),
    );
    mount();
    await waitFor(() => expect(m.preferenceGet).toHaveBeenCalled());

    act(() => {
      useWorkspaceGuideUi
        .getState()
        .requestPageGuide("/admin/places", { auto: true });
    });
    await waitFor(() =>
      expect(useWorkspaceGuideUi.getState().pageGuideRequest).toBeNull(),
    );
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByRole("dialog")).toBeNull();

    act(() => {
      useWorkspaceGuideUi.getState().requestPageGuide("/admin/places");
    });
    expect(
      await screen.findByRole("dialog", { name: /Residencies & units.*Add a residence or unit/ }),
    ).toBeVisible();
    expect(screen.getByText("Step 2 of 5")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: /Next/ }));
    expect(screen.getByText("Step 3 of 5")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /Next/ }));
    expect(screen.getByText("Step 4 of 5")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /Next/ }));
    expect(screen.getByText("Step 5 of 5")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    await waitFor(() =>
      expect(m.preferenceSet).toHaveBeenLastCalledWith(
        WORKSPACE_GUIDE_PREFERENCE_KEY,
        {
          "site:site-1:module:properties": {
            dismissedAt: "2027-01-01T10:00:00Z",
            lastStep: 1,
            completedAt: expect.any(String),
          },
        },
      ),
    );
  });

  it("closes and saves progress when navigation leaves the guide page", async () => {
    const { rerender } = mount();
    await waitFor(() => expect(m.preferenceGet).toHaveBeenCalled());

    act(() => {
      useWorkspaceGuideUi.getState().requestPageGuide("/admin/places");
    });
    expect(await screen.findByRole("dialog")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /Next/ }));
    expect(screen.getByText("Step 2 of 5")).toBeVisible();

    m.pathname = "/admin/people";
    rerender();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() =>
      expect(m.preferenceSet).toHaveBeenLastCalledWith(
        WORKSPACE_GUIDE_PREFERENCE_KEY,
        {
          "site:site-1:module:properties": {
            lastStep: 1,
          },
        },
      ),
    );
  });

  it("ignores requests for pages without a guide", async () => {
    m.pathname = "/admin";
    mount();
    await waitFor(() => expect(m.preferenceGet).toHaveBeenCalled());

    act(() => {
      useWorkspaceGuideUi.getState().requestPageGuide("/admin");
    });
    await waitFor(() =>
      expect(useWorkspaceGuideUi.getState().pageGuideRequest).toBeNull(),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("stays closed for a user who is not a Site administrator", async () => {
    m.workspace.data = siteContext({ isAdministrator: false });
    mount();
    await new Promise((resolve) => setTimeout(resolve, 20));

    act(() => {
      useWorkspaceGuideUi.getState().requestPageGuide("/admin/places");
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(m.preferenceGet).not.toHaveBeenCalled();
  });
});
