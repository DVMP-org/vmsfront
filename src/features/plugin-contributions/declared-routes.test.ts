import { describe, expect, it } from "vitest";
import { matchPluginRoutePath, routeSupportsDomain } from "./declared-routes";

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

  it("allows routes without domain restrictions and gates restricted routes", () => {
    expect(routeSupportsDomain(undefined, "commercial")).toBe(true);
    expect(routeSupportsDomain(["residential", "hospitality"], "hospitality")).toBe(true);
    expect(routeSupportsDomain(["residential"], "commercial")).toBe(false);
    expect(routeSupportsDomain(["residential"], undefined)).toBe(false);
  });
});
