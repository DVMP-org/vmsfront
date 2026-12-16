import { describe, expect, it } from "vitest";
import { matchPluginRoutePath } from "./declared-routes";
import { createPluginConnectMessage } from "./plugin-bridge";

describe("declared plugin routes", () => {
  it("matches absolute published route paths and decodes declared parameters", () => {
    expect(matchPluginRoutePath(
      "/plugins/enfold-work-management/work-orders/order%20one",
      "enfold-work-management",
      "/work-orders/:orderId",
    )).toEqual({ orderId: "order one" });
    expect(matchPluginRoutePath(
      "/plugins/enfold-work-management/work-orders",
      "enfold-work-management",
      "/work-orders/:orderId",
    )).toBeNull();
    expect(matchPluginRoutePath(
      "/plugins/another-plugin/work-orders/order-1",
      "enfold-work-management",
      "/work-orders/:orderId",
    )).toBeNull();
  });

  it("uses the Studio runtime connect envelope and carries route params over the host channel", () => {
    expect(createPluginConnectMessage({
      pluginId: "plugin-1",
      pluginVersion: "1.2.3",
      kind: "route",
      contributionKey: "enfold-work-management.order.detail",
      context: { organizationId: "org-1", siteId: "site-1", domain: "residential" },
      params: { orderId: "order-1" },
    })).toEqual({
      type: "vms-plugin-ui:connect",
      protocolVersion: 1,
      plugin: { id: "plugin-1", version: "1.2.3" },
      contribution: { kind: "route", key: "enfold-work-management.order.detail" },
      context: { organizationId: "org-1", siteId: "site-1", domain: "residential" },
      params: { orderId: "order-1" },
    });
  });
});
