import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  useInstalledPlugins: vi.fn(),
  useMarketplaceCategories: vi.fn(),
  usePluginAction: vi.fn(),
  usePluginCatalog: vi.fn(),
  useSiteActivationActions: vi.fn(),
  useSitePlugins: vi.fn(),
  install: vi.fn(),
  activate: vi.fn(),
  suspend: vi.fn(),
}));

vi.mock("./queries", () => ({
  useInstalledPlugins: mocks.useInstalledPlugins,
  useMarketplaceCategories: mocks.useMarketplaceCategories,
  usePluginAction: mocks.usePluginAction,
  usePluginCatalog: mocks.usePluginCatalog,
  useSiteActivationActions: mocks.useSiteActivationActions,
  useSitePlugins: mocks.useSitePlugins,
}));

vi.mock("@/store/app-store", () => ({
  useAppStore: (selector: (state: unknown) => unknown) =>
    selector({ organization: { id: "org-synthetic-1" } }),
}));

vi.mock("@/hooks/use-admin-profile", () => ({
  useAdminProfile: () => ({ data: {}, isLoading: false, isError: false }),
}));

vi.mock("@/features/context/use-workspace-context", () => ({
  useWorkspaceContext: () => ({ data: {}, isLoading: false, isError: false }),
}));

vi.mock("@/features/context/api", () => ({ workspacePermissions: () => [] }));

vi.mock("@/lib/permissions", () => ({ hasAdminPermission: () => true }));

vi.mock("@/hooks/use-url-query-sync", () => ({
  useUrlQuerySync: () => ({
    initializeFromUrl: () => null,
    syncToUrl: vi.fn(),
  }),
}));

import { OrgAdminPluginsPage } from "./OrgAdminPluginsPage";
import { SitePluginActivations } from "./components/SitePluginActivations";

const catalogPlugin = {
  id: "enfold-work-management",
  name: "Enfold Work Management",
  slug: "enfold-work-management",
  description: "Coordinate work across an organization and its Sites.",
  version: "0.1.0",
  category: "operations",
  author: "DVMP",
  price: 0,
  rating: 0,
  review_count: 0,
  installed_count: 0,
  installed: false,
  can_install: true,
  can_enable: true,
  manifest: {
    supported_domains: [
      "residential",
      "commercial",
      "hospitality",
      "mixed_use",
    ],
    contributes: {
      routes: [
        { key: "enfold-work-management.work-orders", path: "/work-orders" },
        {
          key: "enfold-work-management.work-order-detail",
          path: "/work-orders/:orderId",
        },
      ],
      widgets: [
        {
          key: "enfold-work-management.attention",
          slot: "site.dashboard.after_insights",
          domains: ["residential", "commercial", "hospitality", "mixed_use"],
        },
        {
          key: "enfold-work-management.my_work",
          slot: "site.dashboard.after_metrics",
          domains: ["residential", "commercial", "hospitality", "mixed_use"],
        },
        {
          key: "enfold-work-management.work_order_summary",
          slot: "site.work_order.summary",
        },
      ],
    },
  },
};

const sitePlugin = {
  plugin_id: "enfold-work-management",
  name: "Enfold Work Management",
  slug: "enfold-work-management",
  description: "Coordinate work across this Site.",
  category: "operations",
  state: "inactive" as const,
  config_revision: 0,
  requirements: [],
};

function queryState<T>(data: T) {
  return {
    data,
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
  };
}

describe("organization plugin marketplace installation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.useInstalledPlugins.mockReturnValue(queryState([]));
    mocks.useMarketplaceCategories.mockReturnValue(queryState([]));
    mocks.usePluginCatalog.mockReturnValue(
      queryState({
        items: [catalogPlugin],
        page: 1,
        page_size: 12,
        total: 1,
        total_pages: 1,
        has_next: false,
        has_previous: false,
      }),
    );
    mocks.usePluginAction.mockReturnValue({
      isPending: false,
      isError: false,
      mutate: mocks.install,
      reset: vi.fn(),
    });
  });

  it("lists a deployed plugin release and installs it for the organization", async () => {
    render(<OrgAdminPluginsPage />);

    fireEvent.click(screen.getByRole("tab", { name: /Catalogue/ }));

    expect(
      await screen.findByText("Enfold Work Management"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Coordinate work across an organization and its Sites."),
    ).toBeInTheDocument();
    expect(screen.getByText("Residential")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Install" }));

    await waitFor(() =>
      expect(mocks.install).toHaveBeenCalledWith({
        pluginId: "enfold-work-management",
        action: "install",
      }),
    );
    expect(mocks.usePluginCatalog).toHaveBeenCalledWith(
      "org-synthetic-1",
      expect.objectContaining({ page: 1, pageSize: 12 }),
      true,
    );
  });

  it("activates an organization-installed plugin for one Site", async () => {
    let state = sitePlugin;
    mocks.useSitePlugins.mockImplementation(() =>
      queryState({
        site_id: "site-synthetic-1",
        plugins: [state],
        connections: [],
      }),
    );
    mocks.useSiteActivationActions.mockReturnValue({
      activate: { mutate: mocks.activate, isPending: false },
      suspend: { mutate: mocks.suspend, isPending: false },
    });

    const view = render(
      <SitePluginActivations siteId="site-synthetic-1" siteName="Cedar View" />,
    );

    expect(screen.getByText("Enfold Work Management")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Activate" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Activate for this Site" }),
    );

    expect(mocks.activate).toHaveBeenCalledWith(
      { pluginId: "enfold-work-management", bindings: {} },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );

    state = { ...sitePlugin, state: "active" };
    view.rerender(
      <SitePluginActivations siteId="site-synthetic-1" siteName="Cedar View" />,
    );
    expect(screen.getByText("Active")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Suspend" })).toBeInTheDocument();
  });
});
