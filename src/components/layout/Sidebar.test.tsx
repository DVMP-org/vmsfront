import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LoadedPlugin } from "@/types/plugin";

const m = vi.hoisted(() => ({
  pathname: "/admin",
  activePlugins: ["work-management"],
  loadPlugins: vi.fn(),
  store: {
    selectedResidency: null,
    selectedSite: { id: "site-harbour", name: "Harbour Court" },
    organization: { id: "org-harbour" },
  },
  workspace: {
    data: {
      organization_id: "org-harbour",
      site_id: "site-harbour",
      effective_use_case: "residential",
      modules: ["dashboard", "plugins", "properties"],
      module_groups: [],
      active_plugins: ["work-management"],
      management: {
        is_administrator: true,
        roles: [{ code: "site_admin", permissions: ["*"] }],
        effective_permissions: ["*"],
      },
    },
    isPending: false,
    isError: false,
  },
}));

vi.mock("next/navigation", () => ({
  usePathname: () => m.pathname,
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/lib/plugin_loader", () => ({
  loadPlugins: m.loadPlugins,
}));

vi.mock("@/features/context/use-workspace-context", () => ({
  useWorkspaceContext: () => m.workspace,
}));

vi.mock("@/store/app-store", () => ({
  useAppStore: (selector?: (state: unknown) => unknown) =>
    selector ? selector(m.store) : m.store,
}));

vi.mock("./WorkspaceSwitcher", () => ({
  WorkspaceSwitcher: () => <div>Workspace switcher</div>,
}));

vi.mock("framer-motion", async () => {
  const React = await import("react");
  const MotionDiv = React.forwardRef<
    HTMLDivElement,
    React.HTMLAttributes<HTMLDivElement> & {
      initial?: unknown;
      animate?: unknown;
      exit?: unknown;
      transition?: unknown;
    }
  >(({ children, ...props }, ref) => {
    const domProps = Object.fromEntries(
      Object.entries(props).filter(
        ([key]) => !["initial", "animate", "exit", "transition"].includes(key),
      ),
    );
    return React.createElement("div", { ...domProps, ref }, children);
  });
  MotionDiv.displayName = "MotionDiv";
  return {
    motion: {
      div: MotionDiv,
      ul: MotionDiv,
    },
    AnimatePresence: ({ children }: { children: React.ReactNode }) => children,
  };
});

import { useWorkspaceGuideUi } from "@/features/workspace-guide/store";
import { Sidebar } from "./Sidebar";

const plugin: LoadedPlugin = {
  name: "work-management",
  basePath: "/work-management",
  manifest: {
    name: "work-management",
    title: "Work Management",
    icon: "clipboard-list",
    frontend: { basePath: "/work-management" },
    contributes: {
      routes: [
        {
          key: "work-management.work-orders",
          title: "Work orders",
          path: "/work-orders",
          permission: "work-management.work_orders.view",
          layout: "admin",
          exportName: "WorkOrdersPage",
          menu: "Operations",
          menuIcon: "wrench",
          icon: "clipboard-list",
        },
      ],
    },
  },
  contributions: {
    routes: {
      "work-management.work-orders": () => null,
    },
  },
};

beforeEach(() => {
  vi.clearAllMocks();
  m.pathname = "/admin";
  m.activePlugins = ["work-management"];
  m.workspace.data.active_plugins = m.activePlugins;
  m.loadPlugins.mockResolvedValue([plugin]);
});

describe("Sidebar plugin navigation", () => {
  it("renders a plugin section with root menus and Site-scoped child links", async () => {
    m.pathname = "/plugins/work-management/work-orders";

    render(<Sidebar type="admin" />);

    expect(await screen.findByText("Work Management")).toBeVisible();
    const rootMenu = await screen.findByRole("button", {
      name: "Operations",
    });
    await waitFor(() =>
      expect(rootMenu).toHaveAttribute("aria-expanded", "true"),
    );

    const routeLink = await screen.findByRole("link", { name: "Work orders" });
    expect(routeLink).toHaveAttribute(
      "href",
      "/plugins/work-management/work-orders?site_id=site-harbour",
    );
    expect(routeLink).toHaveAttribute("aria-current", "page");
    expect(routeLink.querySelector(".lucide-clipboard-list")).not.toBeNull();

    const pluginSection = document.querySelector(
      '[data-plugin-navigation="work-management"]',
    );
    expect(
      pluginSection?.querySelector("p .lucide-clipboard-list"),
    ).not.toBeNull();
    expect(
      pluginSection?.querySelector(
        '[data-plugin-menu="Operations"] .lucide-wrench',
      ),
    ).not.toBeNull();
    const profileLink = screen.getByRole("link", { name: "Profile" });
    expect(pluginSection).not.toBeNull();
    expect(
      pluginSection!.compareDocumentPosition(profileLink) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    fireEvent.click(rootMenu);
    expect(rootMenu).toHaveAttribute("aria-expanded", "false");
  });

  it("does not render a plugin section when the Site has not activated it", async () => {
    m.activePlugins = [];
    m.workspace.data.active_plugins = [];

    render(<Sidebar type="admin" />);

    await waitFor(() => expect(m.loadPlugins).toHaveBeenCalled());
    expect(screen.queryByText("Work Management")).toBeNull();
    expect(screen.queryByRole("button", { name: "Operations" })).toBeNull();
  });
});

describe("Sidebar workspace guide entry", () => {
  it("asks the guide host to reopen the current Site's guide", async () => {
    useWorkspaceGuideUi.setState({
      requestedKey: null,
      pageGuideRequest: null,
    });
    render(<Sidebar type="admin" />);
    await waitFor(() => expect(m.loadPlugins).toHaveBeenCalled());

    fireEvent.click(screen.getByRole("button", { name: "Workspace guide" }));

    expect(useWorkspaceGuideUi.getState().requestedKey).toBe(
      "site:site-harbour",
    );
  });

  it("requests the Page guide for the page the user is on", async () => {
    m.pathname = "/admin/places";
    useWorkspaceGuideUi.setState({
      requestedKey: null,
      pageGuideRequest: null,
      activeGuide: null,
    });
    render(<Sidebar type="admin" />);
    await waitFor(() => expect(m.loadPlugins).toHaveBeenCalled());

    fireEvent.click(screen.getByRole("button", { name: "Page guide" }));

    expect(useWorkspaceGuideUi.getState().pageGuideRequest).toEqual({
      href: "/admin/places",
      auto: false,
    });
  });

  it("hides the Page guide entry on a page without a guide", async () => {
    m.pathname = "/admin";
    useWorkspaceGuideUi.setState({
      requestedKey: null,
      pageGuideRequest: null,
    });
    render(<Sidebar type="admin" />);
    await waitFor(() => expect(m.loadPlugins).toHaveBeenCalled());

    expect(screen.queryByRole("button", { name: "Page guide" })).toBeNull();
  });

  it("requests the page guide when a module link is followed", async () => {
    const modules = m.workspace.data.modules;
    m.workspace.data.modules = ["people"];
    useWorkspaceGuideUi.setState({
      requestedKey: null,
      pageGuideRequest: null,
    });
    try {
      render(<Sidebar type="admin" />);
      await waitFor(() => expect(m.loadPlugins).toHaveBeenCalled());

      fireEvent.click(
        screen.getByRole("link", { name: "Residents & households" }),
      );

      expect(useWorkspaceGuideUi.getState().pageGuideRequest).toEqual({
        href: "/admin/residential/occupancies?site_id=site-harbour",
        auto: true,
      });
    } finally {
      m.workspace.data.modules = modules;
    }
  });

  it("hides the entry from a user who is not a Site administrator", async () => {
    const management = m.workspace.data.management as {
      is_administrator: boolean;
    };
    const original = management.is_administrator;
    management.is_administrator = false;
    try {
      render(<Sidebar type="admin" />);
      await waitFor(() => expect(m.loadPlugins).toHaveBeenCalled());
      expect(
        screen.queryByRole("button", { name: "Workspace guide" }),
      ).toBeNull();
    } finally {
      management.is_administrator = original;
    }
  });
});
