import assert from "node:assert/strict";
import { test } from "node:test";
import { definePluginWidget } from "../dist/index.js";

test("SDK widget declarations target a host-owned slot", () => {
  const declaration = definePluginWidget({
    key: "enfold-work-management.my-work",
    title: "My work",
    slot: "site.dashboard.after_metrics",
    permission: "enfold.work_orders.view",
    domains: ["residential"],
  });

  assert.equal(declaration.slot, "site.dashboard.after_metrics");
  assert.equal("artifact" in declaration, false);
});
