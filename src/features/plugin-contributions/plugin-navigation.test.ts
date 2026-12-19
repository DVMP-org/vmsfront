import { describe, expect, it } from "vitest";
import type { PluginRouteDeclaration } from "@dvmp-org/plugin-sdk";
import type { LoadedPlugin } from "@/types/plugin";
import {
  buildPluginNavigationGroups,
  findActivePluginNavigation,
} from "./plugin-navigation";

function pluginWithRoutes(
  routes: PluginRouteDeclaration[],
  name = "enfold-work-management",
): LoadedPlugin {
  return {
    name,
    basePath: `/${name}`,
    manifest: {
      name,
      title: "Enfold Work Management",
      icon: "hammer",
      frontend: { basePath: `/${name}` },
      contributes: { routes },
    },
    contributions: {
      routes: Object.fromEntries(
        routes.map((route) => [route.key, () => null]),
      ),
    },
  };
}

const workOrderRoutes: PluginRouteDeclaration[] = [
  {
    key: "enfold-work-management.work-orders",
    title: "Work orders",
    path: "/work-orders",
    permission: "enfold-work-management.work_orders.view",
    layout: "admin",
    exportName: "WorkOrdersPage",
  },
  {
    key: "enfold-work-management.work-order-detail",
    title: "Work order detail",
    path: "/work-orders/:orderId",
    permission: "enfold-work-management.work_orders.view",
    layout: "admin",
    exportName: "WorkOrderDetailPage",
  },
  {
    key: "enfold-work-management.workspace",
    title: "Work order workspace",
    path: "/workspace",
    permission: "enfold-work-management.work_orders.view",
    layout: "workspace",
    exportName: "WorkOrderWorkspacePage",
  },
];

describe("plugin sidebar navigation", () => {
  it("groups declared admin routes under the plugin as a submenu", () => {
    const plugin = pluginWithRoutes(workOrderRoutes);

    const groups = buildPluginNavigationGroups([plugin], {
      layout: "site_admin",
      activePlugins: [plugin.name],
      permissions: ["enfold-work-management.work_orders.view"],
      domain: "residential",
    });

    expect(groups).toHaveLength(1);
    expect(groups[0].label).toBe("Enfold Work Management");
    expect(groups[0].routes).toEqual([
      {
        key: "enfold-work-management.work-orders",
        label: "Work orders",
        href: "/plugins/enfold-work-management/work-orders",
        icon: undefined,
        path: "work-orders",
      },
    ]);
  });

  it("ignores inactive plugins, unauthorized routes and mismatched domains", () => {
    const plugin = pluginWithRoutes([
      ...workOrderRoutes,
      {
        key: "enfold-work-management.restricted",
        title: "Restricted",
        path: "/restricted",
        permission: "enfold-work-management.restricted.view",
        layout: "admin",
        exportName: "RestrictedPage",
        domains: ["hospitality"],
      },
    ]);

    expect(
      buildPluginNavigationGroups([plugin], {
        layout: "site_admin",
        activePlugins: [],
        permissions: ["*"],
      }),
    ).toEqual([]);
    expect(
      buildPluginNavigationGroups([plugin], {
        layout: "site_admin",
        activePlugins: [plugin.name],
        permissions: [],
      }),
    ).toEqual([]);
    expect(
      buildPluginNavigationGroups([plugin], {
        layout: "site_admin",
        activePlugins: [plugin.name],
        permissions: ["*"],
        domain: "commercial",
      }),
    ).toHaveLength(1);
    expect(
      buildPluginNavigationGroups([plugin], {
        layout: "party",
        activePlugins: [plugin.name],
        permissions: ["*"],
        domain: "residential",
      }),
    ).toHaveLength(1);
  });

  it("keeps legacy route tables as a fallback when declarations are absent", () => {
    const plugin: LoadedPlugin = {
      name: "electricity",
      basePath: "/electricity",
      manifest: {
        name: "electricity",
        title: "Electricity",
        frontend: { basePath: "/electricity" },
      },
      adminRoutes: [
        { path: "/admin", title: "Dashboard", icon: "zap" } as never,
      ],
    };

    expect(
      buildPluginNavigationGroups([plugin], {
        layout: "site_admin",
        activePlugins: [plugin.name],
        permissions: ["*"],
      }),
    ).toEqual([
      {
        name: "electricity",
        basePath: "/electricity",
        label: "Electricity",
        icon: undefined,
        routes: [
          {
            key: "electricity:site_admin:admin",
            label: "Dashboard",
            href: "/plugins/electricity/admin",
            icon: "zap",
            path: "admin",
          },
        ],
      },
    ]);
  });

  it("resolves the most specific active route for nested plugin paths", () => {
    const plugin = pluginWithRoutes([
      {
        key: "enfold-work-management.work-orders",
        title: "Work orders",
        path: "/work-orders",
        permission: "enfold-work-management.work_orders.view",
        layout: "admin",
        exportName: "WorkOrdersPage",
      },
      {
        key: "enfold-work-management.work-orders-new",
        title: "New work order",
        path: "/work-orders/new",
        permission: "enfold-work-management.work_orders.manage",
        layout: "admin",
        exportName: "NewWorkOrderPage",
      },
    ]);
    const groups = buildPluginNavigationGroups([plugin], {
      layout: "site_admin",
      activePlugins: [plugin.name],
      permissions: ["*"],
    });

    expect(
      findActivePluginNavigation(
        groups,
        "/plugins/enfold-work-management/work-orders/123",
      ),
    ).toEqual({
      pluginName: "enfold-work-management",
      routeKey: "enfold-work-management.work-orders",
    });
    expect(
      findActivePluginNavigation(
        groups,
        "/plugins/enfold-work-management/work-orders/new",
      ),
    ).toEqual({
      pluginName: "enfold-work-management",
      routeKey: "enfold-work-management.work-orders-new",
    });
    expect(
      findActivePluginNavigation(groups, "/admin/plugins"),
    ).toBeNull();
  });
});
