import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import type { BackendPlugin } from "@/types/plugin";
import { loadEnabledPluginRecords } from "@/lib/plugin_loader";
import { apiClient } from "@/lib/api-client";
import { sha256Hex } from "./artifact-security";
import { PluginWidgetSlot } from "./PluginWidgetSlot";

vi.mock("@/lib/plugin_loader", () => ({ loadEnabledPluginRecords: vi.fn() }));
vi.mock("@/lib/api-client", () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

const html = '<!doctype html><html><head></head><body><div id="plugin-root"></div><script type="module">document.querySelector("#plugin-root").textContent="Loaded"</script></body></html>';
const checksum = await sha256Hex(html);
const context = {
  organizationId: "org-test",
  siteId: "site-test",
  userId: "user-test",
  permissions: ["enfold.work_orders.view"],
  activePlugins: ["enfold-work-management"],
  domain: "residential" as const,
};
const plugin = {
  id: "plugin-001",
  name: "enfold-work-management",
  version: "0.1.0",
  enabled: true,
  manifest: {
    prefix: "/enfold-work-management",
    contributes: {
      widgets: [{
        key: "enfold-work-management.my-work",
        title: "My work",
        slot: "site.dashboard.after_metrics",
        permission: "enfold.work_orders.view",
        domains: ["residential"],
        artifact: { id: "enfold-work-management.my-work", version: "0.1.0", sha256: checksum, path: "ignored/path.html" },
      }],
      operations: [],
    },
  },
} as BackendPlugin;

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("Core-approved plugin widget artifacts", () => {
  it("fetches a verified artifact through the authenticated host and sandboxes it", async () => {
    vi.mocked(loadEnabledPluginRecords).mockResolvedValue([plugin]);
    vi.mocked(apiClient.get).mockResolvedValue(html as never);

    render(<PluginWidgetSlot slot="site.dashboard.after_metrics" context={context} />);
    const frame = await screen.findByTitle("My work");

    expect(apiClient.get).toHaveBeenCalledWith(
      "/sites/site-test/plugins/enfold-work-management/artifacts/enfold-work-management.my-work/versions/0.1.0",
      { responseType: "text" },
    );
    expect(frame).toHaveAttribute("sandbox", "allow-scripts");
    expect(frame).toHaveAttribute("referrerpolicy", "no-referrer");
    await waitFor(() => expect(frame.getAttribute("srcdoc")).toContain("connect-src 'none'"));
    expect(frame.getAttribute("srcdoc")).toContain("script-src 'sha256-");
    expect(frame.getAttribute("srcdoc")).not.toContain("ignored/path.html");
  });

  it("does not fetch artifacts for inactive plugins, missing permission, or another effective domain", async () => {
    vi.mocked(loadEnabledPluginRecords).mockResolvedValue([plugin]);
    const { rerender } = render(
      <PluginWidgetSlot slot="site.dashboard.after_metrics" context={{ ...context, activePlugins: [] }} />,
    );
    await waitFor(() => expect(apiClient.get).not.toHaveBeenCalled());
    rerender(
      <PluginWidgetSlot slot="site.dashboard.after_metrics" context={{ ...context, permissions: [] }} />,
    );
    rerender(
      <PluginWidgetSlot slot="site.dashboard.after_metrics" context={{ ...context, permissions: ["enfold.work_orders.view"], domain: "commercial" }} />,
    );
    expect(apiClient.get).not.toHaveBeenCalled();
  });

  it("fails closed when the artifact bytes do not match the Core checksum", async () => {
    vi.mocked(loadEnabledPluginRecords).mockResolvedValue([plugin]);
    vi.mocked(apiClient.get).mockResolvedValue(`${html} ` as never);
    render(<PluginWidgetSlot slot="site.dashboard.after_metrics" context={context} />);
    expect(await screen.findByText("My work is unavailable.")).toBeVisible();
  });
});
