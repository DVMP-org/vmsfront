import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import type { PluginWidgetProps } from "@dvmp-org/plugin-sdk";
import type { BackendPlugin } from "@/types/plugin";
import { useEffect, useState } from "react";

vi.mock("@/lib/plugin_loader", () => ({
  loadEnabledPluginRecords: vi.fn(),
}));

vi.mock("@/lib/api-client", () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

const { loadWidget } = vi.hoisted(() => ({ loadWidget: vi.fn() }));

vi.mock("./widget-registry", () => ({
  PLUGIN_WIDGET_REGISTRY: [
    {
      plugin: "enfold-work-management",
      key: "my-work",
      load: loadWidget,
    },
  ],
}));

import { loadEnabledPluginRecords } from "@/lib/plugin_loader";
import { apiClient } from "@/lib/api-client";
import { PluginWidgetSlot } from "./PluginWidgetSlot";

function TestWorkWidget({ context }: PluginWidgetProps) {
  const [createdId, setCreatedId] = useState("pending");
  useEffect(() => {
    context.api
      .request<{ id: string }>("enfold-work-management.work_orders.create", {
        body: { title: "Inspect the lobby" },
      })
      .then((result) => setCreatedId(result.id));
  }, [context]);
  return (
    <section>
      <h2>My assigned tasks</h2>
      <p>Site: {context.scope.siteId}</p>
      <p>Plugin: {context.pluginId}</p>
      <p>Created: {createdId}</p>
    </section>
  );
}

loadWidget.mockImplementation(async () => ({
  default: TestWorkWidget,
}));

const context = {
  organizationId: "org-test",
  siteId: "site-test",
  placeId: null,
  userId: "user-test",
  permissions: [
    "enfold-work-management.work_orders.view",
    "enfold-work-management.work_orders.manage",
  ],
  activePlugins: ["enfold-work-management"],
};

const plugin = {
  id: "plugin-001",
  name: "enfold-work-management",
  version: "0.1.0",
  enabled: true,
  manifest: {
    prefix: "/enfold-work-management",
    contributes: {
      widgets: [
        {
          key: "my-work",
          title: "My assigned tasks",
          slot: "site.dashboard.my_work",
          permission: "enfold-work-management.work_orders.view",
        },
      ],
      operations: [
        {
          key: "enfold-work-management.work_orders.create",
          method: "POST",
          route: "work-orders",
          capability: "enfold-work-management.work_orders.manage",
          path_parameters: {},
          request_schema: {
            type: "object",
            properties: { title: { type: "string", minLength: 1 } },
            required: ["title"],
            additionalProperties: false,
          },
        },
      ],
    },
  },
} as BackendPlugin;

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("PluginWidgetSlot", () => {
  it("lazy-mounts an approved React component for an active Site plugin", async () => {
    vi.mocked(loadEnabledPluginRecords).mockResolvedValue([plugin]);
    vi.mocked(apiClient.post).mockResolvedValue({ id: "order-001" } as never);

    render(
      <PluginWidgetSlot slot="site.dashboard.my_work" context={context} />,
    );

    expect(await screen.findByRole("heading", { name: "My assigned tasks" })).toBeVisible();
    expect(screen.getByText("Site: site-test")).toBeVisible();
    expect(screen.getByText("Plugin: plugin-001")).toBeVisible();
    expect(await screen.findByText("Created: order-001")).toBeVisible();
    expect(apiClient.post).toHaveBeenCalledWith(
      "/enfold-work-management/work-orders",
      { title: "Inspect the lobby" },
    );
    await waitFor(() => expect(loadWidget).toHaveBeenCalledTimes(1));
  });

  it("does not import or render a widget when the plugin is inactive or permission is missing", async () => {
    vi.mocked(loadEnabledPluginRecords).mockResolvedValue([plugin]);

    const { rerender } = render(
      <PluginWidgetSlot
        slot="site.dashboard.my_work"
        context={{ ...context, activePlugins: [] }}
      />,
    );
    await waitFor(() => expect(loadEnabledPluginRecords).toHaveBeenCalledTimes(1));
    expect(loadWidget).not.toHaveBeenCalled();

    rerender(
      <PluginWidgetSlot
        slot="site.dashboard.my_work"
        context={{ ...context, permissions: [] }}
      />,
    );
    expect(loadWidget).not.toHaveBeenCalled();
  });
});
