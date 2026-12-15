import assert from "node:assert/strict";
import { test } from "node:test";
import { MessageChannel } from "node:worker_threads";
import { createPluginApiClient } from "../dist/index.js";

test("SDK bridge sends manifest operation keys without auth credentials", async () => {
  const channel = new MessageChannel();
  const client = createPluginApiClient(channel.port1);
  channel.port2.on("message", (request) => {
    assert.equal(request.type, "vms-plugin-widget:api-request");
    assert.equal(request.operation, "enfold-work-management.work_orders.list");
    assert.deepEqual(request.pathParameters, {});
    assert.deepEqual(request.body, { status: "open" });
    assert.equal("token" in request, false);
    assert.equal("authorization" in request, false);
    channel.port2.postMessage({
      type: "vms-plugin-widget:api-result",
      requestId: request.requestId,
      ok: true,
      result: { total: 1 },
    });
  });

  assert.deepEqual(
    await client.request("enfold-work-management.work_orders.list", {
      body: { status: "open" },
    }),
    { total: 1 },
  );
  client.close();
  channel.port2.close();
});

test("SDK bridge keeps path parameters separate from the request body", async () => {
  const channel = new MessageChannel();
  const client = createPluginApiClient(channel.port1);
  channel.port2.on("message", (request) => {
    assert.deepEqual(request.pathParameters, {
      order_id: "123e4567-e89b-42d3-a456-426614174000",
    });
    assert.deepEqual(request.body, { title: "Inspect the lobby" });
    channel.port2.postMessage({
      type: "vms-plugin-widget:api-result",
      requestId: request.requestId,
      ok: true,
      result: {},
    });
  });

  await client.request("enfold-work-management.work_orders.tasks.create", {
    pathParameters: { order_id: "123e4567-e89b-42d3-a456-426614174000" },
    body: { title: "Inspect the lobby" },
  });
  client.close();
  channel.port2.close();
});

test("SDK bridge rejects undeclared request fields", async () => {
  const channel = new MessageChannel();
  const client = createPluginApiClient(channel.port1);
  await assert.rejects(
    client.request("operation", { args: { title: "Bad" } }),
    /only pathParameters and body/,
  );
  client.close();
  channel.port2.close();
});
