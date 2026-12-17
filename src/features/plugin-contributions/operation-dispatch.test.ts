import { describe, expect, it, vi } from "vitest";
import {
  dispatchPluginApiOperation,
  toPluginOperationRequest,
  type PluginApiOperation,
} from "./operation-dispatch";

const operations: PluginApiOperation[] = [
  {
    key: "enfold-work-management.work_orders.tasks.create",
    method: "POST",
    route: "work-orders/{order_id}/tasks",
    capability: "enfold-work-management.work_orders.manage",
    path_parameters: { order_id: { type: "string", format: "uuid" } },
    request_schema: {
      type: "object",
      properties: { title: { type: "string", minLength: 1, maxLength: 180 } },
      required: ["title"],
      additionalProperties: false,
    },
  },
];

const pathParameters = { order_id: "123e4567-e89b-42d3-a456-426614174000" };
const body = { title: "Inspect the lobby" };

describe("plugin API operation dispatch", () => {
  it("maps a declared operation through the authenticated host client", async () => {
    const post = vi.fn().mockResolvedValue({ id: "task-1" });
    const api = { get: vi.fn(), post, put: vi.fn(), patch: vi.fn(), delete: vi.fn() };
    const result = await dispatchPluginApiOperation({
      api,
      pluginPrefix: "/enfold-work-management",
      operations,
      operation: operations[0].key,
      pathParameters,
      body,
      permissions: ["enfold-work-management.work_orders.manage"],
    });
    expect(post).toHaveBeenCalledWith(
      "/enfold-work-management/work-orders/123e4567-e89b-42d3-a456-426614174000/tasks",
      body,
    );
    expect(result).toEqual({ id: "task-1"});
  });

  it("rejects undeclared operations, body fields, path parameters and missing grants", async () => {
    const api = { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() };
    const base = {
      api,
      pluginPrefix: "/enfold-work-management",
      operations,
      operation: operations[0].key,
      permissions: ["enfold-work-management.work_orders.manage"],
      pathParameters,
      body,
    };
    await expect(dispatchPluginApiOperation({ ...base, operation: "work_orders.delete" })).rejects.toThrow(/not declared/);
    await expect(dispatchPluginApiOperation({ ...base, pathParameters: { order_id: "not-a-uuid" } })).rejects.toThrow(/UUID/);
    await expect(dispatchPluginApiOperation({ ...base, pathParameters: { ...pathParameters, extra: "123e4567-e89b-42d3-a456-426614174000" } })).rejects.toThrow(/Undeclared path parameter/);
    await expect(dispatchPluginApiOperation({ ...base, body: { ...body, is_admin: true } })).rejects.toThrow(/Undeclared argument/);
    await expect(dispatchPluginApiOperation({ ...base, body: {} })).rejects.toThrow(/Missing required argument/);
    await expect(dispatchPluginApiOperation({ ...base, permissions: [] })).rejects.toThrow(/lacks the permission/);
    expect(api.post).not.toHaveBeenCalled();
  });

  it("keeps path parameters and request bodies separate in the SDK contract", () => {
    expect(
      toPluginOperationRequest({ pathParameters, body }),
    ).toEqual({ pathParameters, body });
    expect(() => toPluginOperationRequest({ args: body })).toThrow(/only pathParameters and body/);
  });
});
