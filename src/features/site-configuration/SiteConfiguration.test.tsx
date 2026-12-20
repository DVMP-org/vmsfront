import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { sitesApi } from "@/features/sites/api";
import { SiteConfiguration } from "./SiteConfiguration";

const mocks = vi.hoisted(() => ({
  selectedSite: { id: "site-1", name: "Harbour Campus" } as {
    id: string;
    name: string;
  } | null,
  workspace: {
    data: {
      effective_use_case: "hospitality",
      management: { is_administrator: true, mode: "local" },
    },
  },
  url: new URLSearchParams(),
  syncToUrl: vi.fn(),
  update: vi.fn(),
}));

vi.mock("@/hooks/use-url-query-sync", () => ({
  useUrlQuerySync: () => ({
    initializeFromUrl: (key: string) =>
      key === "tab" ? mocks.url.get("tab") ?? "general" : undefined,
    syncToUrl: mocks.syncToUrl,
  }),
}));

vi.mock("@/store/app-store", () => ({
  useAppStore: (
    selector: (state: { selectedSite: typeof mocks.selectedSite }) => unknown,
  ) => selector({ selectedSite: mocks.selectedSite }),
}));
vi.mock("@/features/context/use-workspace-context", () => ({
  useWorkspaceContext: () => mocks.workspace,
}));
vi.mock("@/features/modules/SiteModulesPanel", () => ({
  SiteModulesPanel: ({
    siteId,
    canEdit,
  }: {
    siteId: string;
    canEdit: boolean;
  }) => (
    <div data-testid="site-modules">
      {siteId}:{String(canEdit)}
    </div>
  ),
}));
vi.mock("@/features/managers/SiteRolesPanel", () => ({
  SiteRolesPanel: () => <div data-testid="site-roles" />,
}));
vi.mock("@/features/files/components/AttachmentManager", () => ({
  AttachmentManager: ({ title }: { title: string }) => (
    <div data-testid="site-attachment">{title}</div>
  ),
}));
vi.mock("@/features/sites/api", () => ({
  sitesApi: { get: vi.fn(), update: mocks.update },
}));
vi.mock("@/features/policies/components/SitePoliciesPanel", () => ({
  SitePoliciesPanel: () => <div data-testid="site-policies" />,
}));

function mount() {
  return render(
    <QueryClientProvider
      client={
        new QueryClient({
          defaultOptions: { queries: { retry: false } },
        })
      }
    >
      <SiteConfiguration />
    </QueryClientProvider>,
  );
}

describe("SiteConfiguration", () => {
  beforeEach(() => {
    mocks.url = new URLSearchParams();
    mocks.syncToUrl.mockReset();
    mocks.selectedSite = { id: "site-1", name: "Harbour Campus" };
    vi.mocked(sitesApi.get).mockResolvedValue({
      id: "site-1",
      organization_id: "org-1",
      parent_site_id: null,
      name: "Harbour Campus",
      use_case: "hospitality",
      description: null,
      address: "1 Harbour Road",
      is_active: true,
      notification_settings: {
        maintenance_updates: true,
        resident_announcements: true,
        emergency_alerts: true,
        visitor_arrivals: true,
        weekly_operations_summary: false,
      },
      credential_prefixes: {
        invitation: "INV",
        party_badge: "BDG",
        contractor_permit: "PER",
        employee_badge: "EMP",
      },
      updated_at: "2026-11-09T00:00:00Z",
      created_at: "2026-11-09T00:00:00Z",
      slug: "harbour-campus",
      ancestors: [],
      child_sites: [],
      places: [],
    });
    mocks.update.mockResolvedValue({});
  });

  it("loads module configuration for the selected Site", async () => {
    mount();

    expect(
      await screen.findByRole("heading", { name: "Harbour Campus" }),
    ).toBeVisible();
    expect(
      screen.getByRole("tablist", { name: "Site configuration sections" }),
    ).toBeVisible();
    expect(screen.getByRole("tablist")).toBeVisible();
    fireEvent.click(screen.getByRole("tab", { name: "Operations" }));
    expect(screen.getByTestId("site-modules")).toHaveTextContent("site-1:true");
    expect(
      screen.getByRole("tab", { name: "Operations" }),
    ).toHaveAttribute("aria-selected", "true");
    expect(mocks.syncToUrl).toHaveBeenCalledWith({ tab: "operations" });
    expect(sitesApi.get).toHaveBeenCalledWith("site-1");
  });

  it("keeps each configuration area inside the top tab panel", async () => {
    mount();
    const panel = await screen.findByRole("tabpanel");

    expect(screen.getByRole("heading", { name: "Site details" })).toBeVisible();
    expect(panel).toHaveAttribute("aria-labelledby", "site-config-tab-general");

    fireEvent.click(screen.getByRole("tab", { name: "Gates & checkpoints" }));
    expect(
      screen.getByRole("link", { name: /open gates/i }),
    ).toHaveAttribute("href", "/admin/gates");

    fireEvent.click(screen.getByRole("tab", { name: "Checkpoint rules" }));
    expect(
      screen.getByRole("link", { name: /open checkpoints/i }),
    ).toHaveAttribute("href", "/admin/gates");

    fireEvent.click(screen.getByRole("tab", { name: "Roles & permissions" }));
    expect(screen.getAllByTestId("site-roles").length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("tab", { name: "Credential prefixes" }));
    expect(
      screen.getByRole("textbox", { name: "Visitor invitation prefix" }),
    ).toBeVisible();
    expect(
      screen.getByRole("textbox", { name: "Employee badge prefix" }),
    ).toBeVisible();

    fireEvent.click(screen.getByRole("tab", { name: "Policies" }));
    expect(await screen.findByTestId("site-policies")).toBeVisible();

    fireEvent.click(screen.getByRole("tab", { name: "Notifications" }));
    expect(
      screen.getByRole("heading", { name: "Notification preferences" }),
    ).toBeVisible();
    expect(screen.getByRole("checkbox", { name: /maintenance updates/i })).toBeVisible();
  });

  it("asks the user to select a site instead of guessing a workspace", () => {
    mocks.selectedSite = null;
    mount();

    expect(screen.getByText("Select a site workspace")).toBeVisible();
  });

  it("opens the policies section named by the URL", async () => {
    mocks.url = new URLSearchParams("tab=policies");
    mount();

    expect(await screen.findByTestId("site-policies")).toBeInTheDocument();
  });

  it("persists Site-level notification preferences", async () => {
    mount();

    fireEvent.click(
      await screen.findByRole("tab", { name: "Notifications" }),
    );
    fireEvent.click(
      screen.getByRole("checkbox", { name: /Weekly operations summary/ }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Save notification preferences" }),
    );

    await waitFor(() =>
      expect(mocks.update).toHaveBeenCalledWith("site-1", {
        notification_settings: expect.objectContaining({
          maintenance_updates: true,
          weekly_operations_summary: true,
        }),
      }),
    );
  });
});
