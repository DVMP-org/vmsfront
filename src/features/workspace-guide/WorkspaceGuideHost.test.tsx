import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  pathname: "/admin",
  userId: "user-1" as string | null,
  workspace: {
    data: null as unknown,
    isPending: false,
    isError: false,
  },
  activation: vi.fn(),
  modules: vi.fn(),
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
vi.mock("./api", () => ({ siteActivationApi: { get: m.activation } }));
vi.mock("@/features/modules/api", () => ({
  siteModulesApi: { get: m.modules },
}));
vi.mock("@/features/user-preferences/api", () => ({
  getUserPreference: m.preferenceGet,
  setUserPreference: m.preferenceSet,
}));

import { WORKSPACE_GUIDE_PREFERENCE_KEY } from "./state";
import { useWorkspaceGuideUi } from "./store";
import { WorkspaceGuideHost } from "./WorkspaceGuideHost";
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

const ACTIVATION = {
  site_id: "site-1",
  site_slug: "hillcrest",
  completed: 1,
  total: 2,
  next_step: "person",
  milestones: [
    { key: "place", complete: true, count: 1, first_at: "2027-01-01T09:00:00Z" },
    { key: "person", complete: false, count: 0, first_at: null },
  ],
};

const MODULE_LIST = {
  site_id: "site-1",
  effective_use_case: "residential",
  modules: [
    {
      key: "properties",
      label: "Property management",
      description: "Properties, buildings, floors and units or spaces.",
      enabled: true,
      supported: true,
    },
    {
      key: "leases",
      label: "Leases",
      description: "Agreement dates, rent, expiry and renewal state.",
      enabled: false,
      supported: true,
    },
  ],
};

function storedPreference(value: unknown) {
  return { key: WORKSPACE_GUIDE_PREFERENCE_KEY, exists: value !== null, value };
}

function mount() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const tree = () => (
    <QueryClientProvider client={client}>
      <WorkspaceGuideHost />
    </QueryClientProvider>
  );
  const view = render(tree());
  return { view, rerender: () => view.rerender(tree()) };
}

function mountBothGuides() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const tree = () => (
    <QueryClientProvider client={client}>
      <WorkspaceGuideHost />
      <WorkspacePageGuideHost />
    </QueryClientProvider>
  );
  const view = render(tree());
  return { view, rerender: () => view.rerender(tree()) };
}

beforeEach(() => {
  m.pathname = "/admin";
  m.userId = "user-1";
  m.workspace.data = siteContext();
  m.workspace.isPending = false;
  m.workspace.isError = false;
  m.activation.mockReset().mockResolvedValue(ACTIVATION);
  m.modules.mockReset().mockResolvedValue(MODULE_LIST);
  m.preferenceGet
    .mockReset()
    .mockResolvedValue(storedPreference(null));
  m.preferenceSet
    .mockReset()
    .mockImplementation(async (key: string, value: unknown) => ({
      key,
      exists: true,
      value,
    }));
  useWorkspaceGuideUi.setState({
    requestedKey: null,
    pageGuideRequest: null,
    activeGuide: null,
  });
});

describe("WorkspaceGuideHost", () => {
  it("opens on the workspace home with the setup wizard and real capabilities", async () => {
    mount();

    expect(await screen.findByRole("dialog")).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Set up Hillcrest Site" }),
    ).toBeVisible();
    expect(m.preferenceGet).toHaveBeenCalledWith(
      WORKSPACE_GUIDE_PREFERENCE_KEY,
    );
    expect(m.activation).toHaveBeenCalledWith("site-1");

    fireEvent.click(
      screen.getByRole("button", { name: "See what this workspace can do" }),
    );

    expect(
      screen.getByRole("heading", {
        name: "What you can do in Hillcrest Site",
      }),
    ).toBeVisible();
    expect(screen.getByText("Property management")).toBeVisible();
    expect(
      screen.getByText("Available for Residential but turned off: Leases."),
    ).toBeVisible();
  });

  it("saves the dismissal and resumes at the saved step when reopened", async () => {
    mount();
    await screen.findByRole("dialog");

    fireEvent.click(
      screen.getByRole("button", { name: "See what this workspace can do" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Skip guide" }));

    await waitFor(() =>
      expect(m.preferenceSet).toHaveBeenCalledWith(
        WORKSPACE_GUIDE_PREFERENCE_KEY,
        {
          "site:site-1": {
            dismissedAt: expect.any(String),
            lastStep: 1,
          },
        },
      ),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    act(() => {
      useWorkspaceGuideUi.getState().requestOpen("site:site-1");
    });

    expect(await screen.findByRole("dialog")).toBeVisible();
    expect(screen.getByText("Step 2 of 3")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "Skip guide" }));
    await waitFor(() =>
      expect(m.preferenceSet).toHaveBeenLastCalledWith(
        WORKSPACE_GUIDE_PREFERENCE_KEY,
        {
          "site:site-1": {
            dismissedAt: expect.any(String),
            lastStep: 1,
          },
        },
      ),
    );
  });

  it("saves completion when the guide is finished", async () => {
    mount();
    await screen.findByRole("dialog");

    fireEvent.click(
      screen.getByRole("button", { name: "See what this workspace can do" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText("Step 3 of 3")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));

    await waitFor(() =>
      expect(m.preferenceSet).toHaveBeenCalledWith(
        WORKSPACE_GUIDE_PREFERENCE_KEY,
        {
          "site:site-1": { completedAt: expect.any(String) },
        },
      ),
    );
    expect(useWorkspaceGuideUi.getState().pageGuideRequest).toBeNull();
  });

  it("requests the module page guide when a destination with one is opened", async () => {
    mount();
    await screen.findByRole("dialog");

    fireEvent.click(
      screen.getByRole("button", { name: "See what this workspace can do" }),
    );
    fireEvent.click(
      screen.getByRole("link", { name: /Property management/ }),
    );

    expect(useWorkspaceGuideUi.getState().pageGuideRequest).toEqual({
      href: "/admin/residential/units?site_id=site-1",
      auto: false,
    });
  });

  it("opens the next setup item's real create flow from Next", async () => {
    mount();
    await screen.findByRole("dialog");

    const next = screen.getByRole("link", { name: /Next/ });
    expect(next).toHaveAttribute(
      "href",
      "/admin/residential/occupancies?site_id=site-1",
    );
    fireEvent.click(next);

    expect(useWorkspaceGuideUi.getState().pageGuideRequest).toEqual({
      href: "/admin/residential/occupancies?site_id=site-1",
      auto: false,
      startAt: "create",
    });
  });

  it("opens a lease setup operation at the draft-lease flow", async () => {
    const base = siteContext() as ReturnType<typeof siteContext>;
    m.workspace.data = {
      ...base,
      modules: [...base.modules, "leases"],
      module_details: [
        ...base.module_details,
        {
          key: "leases",
          label: "Leases",
          description: "Agreement dates, rent, expiry and renewal state.",
        },
      ],
    };
    mount();
    await screen.findByRole("dialog");

    fireEvent.click(
      screen.getByRole("link", {
        name: /Draft leases and occupancy agreements/,
      }),
    );

    expect(useWorkspaceGuideUi.getState().pageGuideRequest).toEqual({
      href: "/admin/residential/leases?site_id=site-1",
      auto: false,
      startAt: "create",
    });
  });

  it("does not request a page guide when the wizard is skipped", async () => {
    mount();
    await screen.findByRole("dialog");

    fireEvent.click(screen.getByRole("button", { name: "Skip setup" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(useWorkspaceGuideUi.getState().pageGuideRequest).toBeNull();
  });

  it("does not reopen for a user who already dismissed this Site", async () => {
    m.preferenceGet.mockResolvedValue(
      storedPreference({
        "site:site-1": { dismissedAt: "2027-01-01T10:00:00Z", lastStep: 0 },
      }),
    );
    mount();

    await waitFor(() => expect(m.preferenceGet).toHaveBeenCalled());
    expect(screen.queryByRole("dialog")).toBeNull();

    act(() => {
      useWorkspaceGuideUi.getState().requestOpen("site:site-1");
    });
    expect(await screen.findByRole("dialog")).toBeVisible();
  });

  it("opens for another user whose own preference is empty", async () => {
    m.preferenceGet.mockResolvedValue(
      storedPreference({
        "site:site-1": { completedAt: "2027-01-01T10:00:00Z" },
      }),
    );
    m.userId = "user-1";
    const first = mount();
    await waitFor(() => expect(m.preferenceGet).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("dialog")).toBeNull();
    first.view.unmount();

    m.userId = "user-2";
    m.preferenceGet.mockResolvedValue(storedPreference(null));
    mount();
    expect(await screen.findByRole("dialog")).toBeVisible();
  });

  it("waits for the workspace home before opening on a deep link", async () => {
    m.pathname = "/admin/people";
    const { rerender } = mount();

    await waitFor(() => expect(m.preferenceGet).toHaveBeenCalled());
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(m.activation).not.toHaveBeenCalled();

    m.pathname = "/admin";
    rerender();
    expect(await screen.findByRole("dialog")).toBeVisible();
  });

  it("shows nothing to a user who is not a Site administrator", async () => {
    m.workspace.data = siteContext({ isAdministrator: false });
    mount();

    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(m.preferenceGet).not.toHaveBeenCalled();
    expect(m.activation).not.toHaveBeenCalled();
  });

  it("still opens when saving the preference is unavailable", async () => {
    m.preferenceGet.mockRejectedValue(new Error("preferences unavailable"));
    m.preferenceSet.mockRejectedValue(new Error("preferences unavailable"));
    mount();

    expect(await screen.findByRole("dialog")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Skip setup" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("keeps the setup wizard and module page guide mutually exclusive", async () => {
    m.pathname = "/admin/places";
    mountBothGuides();
    await waitFor(() => expect(m.preferenceGet).toHaveBeenCalled());

    act(() => {
      useWorkspaceGuideUi.getState().requestOpen("site:site-1");
    });
    expect(await screen.findByRole("dialog")).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Set up Hillcrest Site" }),
    ).toBeVisible();
    expect(useWorkspaceGuideUi.getState().activeGuide).toBe("workspace");

    act(() => {
      useWorkspaceGuideUi
        .getState()
        .requestPageGuide("/admin/places", { auto: false });
    });
    expect(
      await screen.findByRole("dialog", {
        name: /Residencies & units.*Start with the unit directory/,
      }),
    ).toBeVisible();
    await waitFor(() =>
      expect(screen.getAllByRole("dialog")).toHaveLength(1),
    );
    expect(useWorkspaceGuideUi.getState().activeGuide).toBe("page");
    expect(
      screen.queryByRole("heading", { name: "Set up Hillcrest Site" }),
    ).toBeNull();

    act(() => {
      useWorkspaceGuideUi.getState().requestOpen("site:site-1");
    });
    expect(
      await screen.findByRole("heading", { name: "Set up Hillcrest Site" }),
    ).toBeVisible();
    await waitFor(() =>
      expect(screen.getAllByRole("dialog")).toHaveLength(1),
    );
    expect(useWorkspaceGuideUi.getState().activeGuide).toBe("workspace");
    expect(
      screen.queryByRole("dialog", { name: /Residencies & units/ }),
    ).toBeNull();
  });
});
