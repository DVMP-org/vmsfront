import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LoadedPlugin } from "@/types/plugin";

const m = vi.hoisted(() => ({
  pathname: "/admin",
  activePlugins: ["enfold-work-management"],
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
      modules: ["dashboard", "plugins"],
      module_groups: [],
      active_plugins: ["enfold-work-management"],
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

import { Sidebar } from "./Sidebar";

const plugin: LoadedPlugin = {
  name: "enfold-work-management",
  basePath: "/enfold-work-management",
  manifest: {
    name: "enfold-work-management",
    title: "Enfold Work Management",
    frontend: { basePath: "/enfold-work-management" },
    contributes: {
      routes: [
        {
          key: "enfold-work-management.work-orders",
          title: "Work orders",
          path: "/work-orders",
          permission: "enfold-work-management.work_orders.view",
          layout: "admin",
          exportName: "WorkOrdersPage",
        },
      ],
    },
  },
  contributions: {
    routes: {
      "enfold-work-management.work-orders": () => null,
    },
  },
};

beforeEach(() => {
  vi.clearAllMocks();
  m.pathname = "/admin";
  m.activePlugins = ["enfold-work-management"];
  m.workspace.data.active_plugins = m.activePlugins;
  m.loadPlugins.mockResolvedValue([plugin]);
});

describe("Sidebar plugin navigation", () => {
  it("renders the active plugin as a main menu with its route submenu", async () => {
    m.pathname = "/plugins/enfold-work-management/work-orders";

    render(<Sidebar type="admin" />);

    const pluginMenu = await screen.findByRole("button", {
      name: "Enfold Work Management",
    });
    await waitFor(() => expect(pluginMenu).toHaveAttribute("aria-expanded", "true"));

    const routeLink = await screen.findByRole("link", { name: "Work orders" });
    expect(routeLink).toHaveAttribute(
      "href",
      "/plugins/enfold-work-management/work-orders?site_id=site-harbour",
    );
    expect(routeLink).toHaveAttribute("aria-current", "page");

    fireEvent.click(pluginMenu);
    expect(pluginMenu).toHaveAttribute("aria-expanded", "false");
  });

  it("does not render a plugin menu when the Site has not activated it", async () => {
    m.activePlugins = [];
    m.workspace.data.active_plugins = [];

    render(<Sidebar type="admin" />);

    await waitFor(() => expect(m.loadPlugins).toHaveBeenCalled());
    expect(
      screen.queryByRole("button", { name: "Enfold Work Management" }),
    ).toBeNull();
  });
});
