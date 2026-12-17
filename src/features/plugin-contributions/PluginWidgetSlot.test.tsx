import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { useEffect, useState } from "react";
import type { PluginWidgetProps } from "@dvmp-org/plugin-sdk";
import type { LoadedPlugin } from "@/types/plugin";
import { loadPlugins } from "@/lib/plugin_loader";
import { apiClient } from "@/lib/api-client";
import { PluginWidgetSlot } from "./PluginWidgetSlot";

vi.mock("@/lib/plugin_loader", () => ({ loadPlugins: vi.fn() }));
vi.mock("@/lib/api-client", () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

const context = {
  organizationId: "org-test",
  siteId: "site-test",
  userId: "user-test",
  permissions: ["enfold.work_orders.view"],
  activePlugins: ["enfold-work-management"],
  domain: "residential" as const,
};

function WorkOrdersWidget({ context: pluginContext }: PluginWidgetProps) {
  const [count, setCount] = useState("loading");
  useEffect(() => {
    pluginContext.api.request<{ count: number }>("enfold-work-management.work_orders.list")
      .then((result) => setCount(String(result.count)));
  }, [pluginContext.api]);
  return <div>Open work orders: {count}</div>;
}

const plugin = {
  name: "enfold-work-management",
  basePath: "/enfold-work-management",
  backendId: "plugin-001",
  manifest: {
    name: "enfold-work-management",
    title: "Enfold Work Management",
    version: "0.1.0",
    icon: "wrench",
    frontend: { basePath: "/enfold-work-management" },
    prefix: "/enfold-work-management",
    contributes: {
      widgets: [{
        key: "enfold-work-management.my-work",
        title: "My work",
        slot: "site.dashboard.after_metrics",
        permission: "enfold.work_orders.view",
        domains: ["residential"],
      }],
      operations: [{
        key: "enfold-work-management.work_orders.list",
        method: "GET",
        route: "work-orders",
        capability: "enfold.work_orders.view",
        path_parameters: {},
        request_schema: { type: "object", properties: {}, required: [], additionalProperties: false },
      }],
    },
  },
  contributions: { widgets: { "enfold-work-management.my-work": WorkOrdersWidget } },
} as unknown as LoadedPlugin;

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("Core-declared plugin widgets", () => {
  it("mounts the bundled React component and uses the authenticated host API client", async () => {
    vi.mocked(loadPlugins).mockResolvedValue([plugin]);
    vi.mocked(apiClient.get).mockResolvedValue({ count: 3 } as never);

    render(<PluginWidgetSlot slot="site.dashboard.after_metrics" context={context} />);

    expect(await screen.findByText("Open work orders: 3")).toBeVisible();
    expect(apiClient.get).toHaveBeenCalledWith("/enfold-work-management/work-orders", { params: {} });
    expect(document.querySelector("iframe")).toBeNull();
  });

  it("does not mount inactive, unauthorized, wrong-domain, or unbundled contributions", async () => {
    vi.mocked(loadPlugins).mockResolvedValue([plugin]);

    const { rerender } = render(
      <PluginWidgetSlot slot="site.dashboard.after_metrics" context={{ ...context, activePlugins: [] }} />,
    );
    await act(async () => { await Promise.resolve(); });
    expect(screen.queryByText(/Open work orders/)).toBeNull();
    rerender(
      <PluginWidgetSlot slot="site.dashboard.after_metrics" context={{ ...context, permissions: [] }} />,
    );
    expect(screen.queryByText(/Open work orders/)).toBeNull();
    rerender(
      <PluginWidgetSlot slot="site.dashboard.after_metrics" context={{ ...context, domain: "commercial" }} />,
    );
    expect(screen.queryByText(/Open work orders/)).toBeNull();
    rerender(
      <PluginWidgetSlot slot="site.dashboard.after_insights" context={context} />,
    );
    expect(screen.queryByText(/Open work orders/)).toBeNull();
    expect(apiClient.get).not.toHaveBeenCalled();
  });
});
