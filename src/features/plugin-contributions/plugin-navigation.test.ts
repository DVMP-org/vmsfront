import { describe, expect, it } from "vitest";
import type { PluginRouteDeclaration } from "@dvmp-org/plugin-sdk";
import type { LoadedPlugin } from "@/types/plugin";
import {
  buildPluginNavigationGroups,
  findActivePluginNavigation,
} from "./plugin-navigation";

function pluginWithRoutes(
  routes: PluginRouteDeclaration[],
  name = "work-management",
): LoadedPlugin {
  return {
    name,
    basePath: `/${name}`,
    manifest: {
      name,
      title: "Work Management",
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
    key: "work-management.work-orders",
    title: "Work orders",
    path: "/work-orders",
    permission: "work-management.work_orders.view",
    layout: "admin",
    exportName: "WorkOrdersPage",
  },
  {
    key: "work-management.work-order-detail",
    title: "Work order detail",
    path: "/work-orders/:orderId",
    permission: "work-management.work_orders.view",
    layout: "admin",
    exportName: "WorkOrderDetailPage",
  },
  {
    key: "work-management.workspace",
    title: "Work order workspace",
    path: "/workspace",
    permission: "work-management.work_orders.view",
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
      permissions: ["work-management.work_orders.view"],
      domain: "residential",
    });

    expect(groups).toHaveLength(1);
    expect(groups[0].label).toBe("Work Management");
    expect(groups[0].routes).toEqual([
      {
        key: "work-management.work-orders",
        label: "Work orders",
        href: "/plugins/work-management/work-orders",
        icon: undefined,
        path: "work-orders",
      },
    ]);
    expect(groups[0].menus).toEqual([]);
  });

  it("ignores inactive plugins, unauthorized routes and mismatched domains", () => {
    const plugin = pluginWithRoutes([
      ...workOrderRoutes,
      {
        key: "work-management.restricted",
        title: "Restricted",
        path: "/restricted",
        permission: "work-management.restricted.view",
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
        menus: [],
      },
    ]);
  });


  it("groups routes into multiple root menus and reports the active menu", () => {
    const plugin = pluginWithRoutes([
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
      {
        key: "work-management.work-calendar",
        title: "Work calendar",
        path: "/calendar",
        permission: "work-management.work_orders.view",
        layout: "admin",
        exportName: "WorkCalendarPage",
        menu: "Operations",
        menuIcon: "wrench",
        icon: "calendar-days",
      },
      {
        key: "work-management.work-reports",
        title: "Work reports",
        path: "/reports",
        permission: "work-management.work_orders.view",
        layout: "admin",
        exportName: "WorkReportsPage",
        menu: "Insights",
        menuIcon: "gauge",
        icon: "bar-chart-3",
      },
    ]);

    const groups = buildPluginNavigationGroups([plugin], {
      layout: "site_admin",
      activePlugins: [plugin.name],
      permissions: ["*"],
    });

    expect(groups).toHaveLength(1);
    expect(groups[0].routes).toEqual([]);
    expect(groups[0].menus).toEqual([
      {
        key: "work-management:Operations",
        label: "Operations",
        icon: "wrench",
        routes: [
          {
            key: "work-management.work-orders",
            label: "Work orders",
            href: "/plugins/work-management/work-orders",
            icon: "clipboard-list",
            path: "work-orders",
          },
          {
            key: "work-management.work-calendar",
            label: "Work calendar",
            href: "/plugins/work-management/calendar",
            icon: "calendar-days",
            path: "calendar",
          },
        ],
      },
      {
        key: "work-management:Insights",
        label: "Insights",
        icon: "gauge",
        routes: [
          {
            key: "work-management.work-reports",
            label: "Work reports",
            href: "/plugins/work-management/reports",
            icon: "bar-chart-3",
            path: "reports",
          },
        ],
      },
    ]);
    expect(
      findActivePluginNavigation(groups, "/plugins/work-management/calendar"),
    ).toEqual({
      pluginName: "work-management",
      routeKey: "work-management.work-calendar",
      menuKey: "work-management:Operations",
    });
    expect(
      findActivePluginNavigation(
        groups,
        "/plugins/work-management/work-orders/123",
      ),
    ).toEqual({
      pluginName: "work-management",
      routeKey: "work-management.work-orders",
      menuKey: "work-management:Operations",
    });
  });

  it("resolves the most specific active route for nested plugin paths", () => {
    const plugin = pluginWithRoutes([
      {
        key: "work-management.work-orders",
        title: "Work orders",
        path: "/work-orders",
        permission: "work-management.work_orders.view",
        layout: "admin",
        exportName: "WorkOrdersPage",
      },
      {
        key: "work-management.work-orders-new",
        title: "New work order",
        path: "/work-orders/new",
        permission: "work-management.work_orders.manage",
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
        "/plugins/work-management/work-orders/123",
      ),
    ).toEqual({
      pluginName: "work-management",
      routeKey: "work-management.work-orders",
    });
    expect(
      findActivePluginNavigation(
        groups,
        "/plugins/work-management/work-orders/new",
      ),
    ).toEqual({
      pluginName: "work-management",
      routeKey: "work-management.work-orders-new",
    });
    expect(findActivePluginNavigation(groups, "/admin/plugins")).toBeNull();
  });
});
