import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { useEffect, useState } from "react";
import type { PluginWidgetProps } from "@dvmp-org/plugin-sdk";
import type { LoadedPlugin } from "@/types/plugin";
import { loadPlugins } from "@/lib/plugin_loader";
import { apiClient } from "@/lib/api-client";
import { PluginWidgetSlot, resolveWidgetSpans } from "./PluginWidgetSlot";

vi.mock("@/lib/plugin_loader", () => ({ loadPlugins: vi.fn() }));
vi.mock("@/lib/api-client", () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

const context = {
  organizationId: "org-test",
  siteId: "site-test",
  userId: "user-test",
  permissions: ["work-management.work_orders.view"],
  activePlugins: ["work-management"],
  domain: "residential" as const,
};

function WorkOrdersWidget({ context: pluginContext }: PluginWidgetProps) {
  const [count, setCount] = useState("loading");
  useEffect(() => {
    pluginContext.api
      .request<{ count: number }>("work-management.work_orders.list")
      .then((result) => setCount(String(result.count)));
  }, [pluginContext.api]);
  return (
    <div>
      Open work orders: {count}
      <a href={pluginContext.href?.("/work-orders")}>Work order register</a>
    </div>
  );
}

const plugin = {
  name: "work-management",
  basePath: "/work-management",
  backendId: "plugin-001",
  manifest: {
    name: "work-management",
    title: "Work Management",
    version: "0.1.0",
    icon: "wrench",
    frontend: { basePath: "/work-management" },
    prefix: "/work-management",
    contributes: {
      widgets: [
        {
          key: "work-management.my-work",
          title: "My work",
          slot: "site.dashboard.after_metrics",
          permission: "work-management.work_orders.view",
          domains: ["residential"],
        },
      ],
      operations: [
        {
          key: "work-management.work_orders.list",
          method: "GET",
          route: "work-orders",
          capability: "work-management.work_orders.view",
          path_parameters: {},
          request_schema: {
            type: "object",
            properties: {},
            required: [],
            additionalProperties: false,
          },
        },
      ],
    },
  },
  contributions: { widgets: { "work-management.my-work": WorkOrdersWidget } },
} as unknown as LoadedPlugin;

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Core-declared plugin widgets", () => {
  it("mounts the bundled React component and uses the authenticated host API client", async () => {
    vi.mocked(loadPlugins).mockResolvedValue([plugin]);
    vi.mocked(apiClient.get).mockResolvedValue({ count: 3 } as never);

    render(
      <PluginWidgetSlot
        slot="site.dashboard.after_metrics"
        context={context}
      />,
    );

    expect(await screen.findByText("Open work orders: 3")).toBeVisible();
    expect(apiClient.get).toHaveBeenCalledWith("/work-management/work-orders", {
      params: {},
    });
    expect(
      screen.getByRole("link", { name: "Work order register" }),
    ).toHaveAttribute(
      "href",
      "/plugins/work-management/work-orders?site_id=site-test",
    );
    expect(document.querySelector("iframe")).toBeNull();
  });

  it("does not mount inactive, unauthorized, wrong-domain, or unbundled contributions", async () => {
    vi.mocked(loadPlugins).mockResolvedValue([plugin]);

    const { rerender } = render(
      <PluginWidgetSlot
        slot="site.dashboard.after_metrics"
        context={{ ...context, activePlugins: [] }}
      />,
    );
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.queryByText(/Open work orders/)).toBeNull();
    rerender(
      <PluginWidgetSlot
        slot="site.dashboard.after_metrics"
        context={{ ...context, permissions: [] }}
      />,
    );
    expect(screen.queryByText(/Open work orders/)).toBeNull();
    rerender(
      <PluginWidgetSlot
        slot="site.dashboard.after_metrics"
        context={{ ...context, domain: "commercial" }}
      />,
    );
    expect(screen.queryByText(/Open work orders/)).toBeNull();
    rerender(
      <PluginWidgetSlot
        slot="site.dashboard.after_insights"
        context={context}
      />,
    );
    expect(screen.queryByText(/Open work orders/)).toBeNull();
    expect(apiClient.get).not.toHaveBeenCalled();
  });

  it("lays out half-width widgets in the same row", async () => {
    const paired = {
      ...plugin,
      manifest: {
        ...plugin.manifest,
        contributes: {
          ...plugin.manifest.contributes,
          widgets: [
            { ...plugin.manifest.contributes.widgets[0], grid_span: 6 },
            {
              ...plugin.manifest.contributes.widgets[0],
              key: "work-management.work_order_pulse",
              title: "Work order pulse",
              grid_span: 6,
            },
          ],
        },
      },
      contributions: {
        widgets: {
          "work-management.my-work": WorkOrdersWidget,
          "work-management.work_order_pulse": WorkOrdersWidget,
        },
      },
    } as unknown as LoadedPlugin;
    vi.mocked(loadPlugins).mockResolvedValue([paired]);
    vi.mocked(apiClient.get).mockResolvedValue({ count: 1 } as never);

    render(
      <PluginWidgetSlot
        slot="site.dashboard.after_metrics"
        context={context}
      />,
    );

    const slot = await screen
      .findAllByText("Open work orders: 1")
      .then((nodes) => nodes[0]?.closest("[data-plugin-widget-slot]"));
    expect(slot).not.toBeNull();
    const first = slot?.querySelector(
      "[data-plugin-widget-key='work-management.my-work']",
    );
    const second = slot?.querySelector(
      "[data-plugin-widget-key='work-management.work_order_pulse']",
    );
    expect(first).toHaveAttribute("data-plugin-widget-span", "6");
    expect(second).toHaveAttribute("data-plugin-widget-span", "6");
    expect(first?.className).toContain("md:col-span-6");
    expect(second?.className).toContain("md:col-span-6");
  });
});

describe("resolveWidgetSpans", () => {
  const widget = (grid_span?: 6 | 12) => ({
    key: `w-${grid_span ?? "default"}`,
    title: "Widget",
    slot: "site.dashboard.after_metrics" as const,
    permission: "work-management.work_orders.view",
    grid_span,
  });

  it("pairs consecutive half-width widgets", () => {
    expect(resolveWidgetSpans([widget(6), widget(6)])).toEqual([6, 6]);
  });

  it("promotes an unpaired half-width widget to a full row", () => {
    expect(resolveWidgetSpans([widget(6)])).toEqual([12]);
    expect(resolveWidgetSpans([widget(6), widget(12)])).toEqual([12, 12]);
    expect(resolveWidgetSpans([widget(6), widget(6), widget(6)])).toEqual([
      6, 6, 12,
    ]);
  });

  it("keeps explicit full-width widgets on their own rows", () => {
    expect(resolveWidgetSpans([widget(), widget(12)])).toEqual([12, 12]);
  });
});
