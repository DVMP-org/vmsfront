import assert from "node:assert/strict";
import { test } from "node:test";
import { definePluginWidget } from "../dist/index.js";

test("SDK widget declarations target a host-owned slot", () => {
  const declaration = definePluginWidget({
    key: "work-management.my-work",
    title: "My work",
    slot: "site.dashboard.after_metrics",
    permission: "work-management.work_orders.view",
    domains: ["residential"],
  });

  assert.equal(declaration.slot, "site.dashboard.after_metrics");
  assert.equal("artifact" in declaration, false);
});

test("widget declarations accept only half and full spans", () => {
  const widget = {
    key: "work.attention",
    title: "Work order attention",
    slot: "site.dashboard.after_metrics",
    permission: "work.view",
  };

  for (const grid_span of [6, 12]) {
    assert.equal(
      definePluginWidget({ ...widget, grid_span }).grid_span,
      grid_span,
    );
  }
  for (const grid_span of [0, 3, 7, 12.5, "6", null, true]) {
    assert.throws(
      () => definePluginWidget({ ...widget, grid_span }),
      RangeError,
    );
  }
});
