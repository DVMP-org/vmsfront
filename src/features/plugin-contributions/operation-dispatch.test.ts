import { describe, expect, it, vi } from "vitest";
import {
  dispatchPluginApiOperation,
  toPluginOperationRequest,
  type PluginApiOperation,
} from "./operation-dispatch";

const operations: PluginApiOperation[] = [
  {
    key: "work-management.work_orders.tasks.create",
    method: "POST",
    route: "work-orders/{order_id}/tasks",
    capability: "work-management.work_orders.manage",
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
    const api = {
      get: vi.fn(),
      post,
      put: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn(),
    };
    const result = await dispatchPluginApiOperation({
      api,
      pluginPrefix: "/work-management",
      operations,
      operation: operations[0].key,
      pathParameters,
      body,
      permissions: ["work-management.work_orders.manage"],
    });
    expect(post).toHaveBeenCalledWith(
      "/work-management/work-orders/123e4567-e89b-42d3-a456-426614174000/tasks",
      body,
    );
    expect(result).toEqual({ id: "task-1" });
  });

  it("returns the operation payload from Core's response envelope", async () => {
    const get = vi.fn().mockResolvedValue({
      success: true,
      status_code: 200,
      message: "Success",
      data: { places: [{ id: "place-1", name: "Flat A1" }], categories: [] },
    });
    const api = {
      get,
      post: vi.fn(),
      put: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn(),
    };
    const optionsOperations = [
      {
        ...operations[0],
        key: "work-management.work_orders.options",
        method: "GET" as const,
        route: "work-orders/options",
        capability: "work-management.work_orders.view",
        path_parameters: {},
        request_schema: { type: "object" as const },
      },
    ];
    const result = await dispatchPluginApiOperation({
      api,
      pluginPrefix: "/work-management",
      operations: optionsOperations,
      operation: "work-management.work_orders.options",
      pathParameters: {},
      body: {},
      permissions: ["work-management.work_orders.view"],
    });
    expect(get).toHaveBeenCalledWith(
      "/work-management/work-orders/options",
      { params: {} },
    );
    expect(result).toEqual({
      places: [{ id: "place-1", name: "Flat A1" }],
      categories: [],
    });
  });

  it("passes through responses that are not wrapped in a Core envelope", async () => {
    const get = vi.fn().mockResolvedValue({ id: "raw-1" });
    const api = {
      get,
      post: vi.fn(),
      put: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn(),
    };
    const result = await dispatchPluginApiOperation({
      api,
      pluginPrefix: "/work-management",
      operations: [
        {
          ...operations[0],
          key: "work-management.raw",
          method: "GET",
          route: "raw",
          path_parameters: {},
          request_schema: { type: "object" },
        },
      ],
      operation: "work-management.raw",
      pathParameters: {},
      body: {},
      permissions: ["work-management.work_orders.manage"],
    });
    expect(result).toEqual({ id: "raw-1" });
  });

  it("dispatches an idempotent POST through the idempotent client", async () => {
    const post = vi.fn().mockResolvedValue({ id: "purchase-1" });
    const postIdempotent = vi.fn().mockResolvedValue({ id: "purchase-1" });
    const api = {
      get: vi.fn(),
      post,
      postIdempotent,
      put: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn(),
    };
    const idempotentOperations: PluginApiOperation[] = [
      {
        ...operations[0],
        key: "electricity.purchases.token",
        route: "purchase/token",
        capability: "electricity.purchases.manage",
        path_parameters: {},
        idempotent: true,
      },
    ];
    const result = await dispatchPluginApiOperation({
      api,
      pluginPrefix: "/electricity",
      operations: idempotentOperations,
      operation: "electricity.purchases.token",
      pathParameters: {},
      body,
      permissions: ["electricity.purchases.manage"],
    });
    expect(postIdempotent).toHaveBeenCalledWith(
      "/electricity/purchase/token",
      body,
    );
    expect(post).not.toHaveBeenCalled();
    expect(result).toEqual({ id: "purchase-1" });
  });

  it("rejects undeclared operations, body fields, path parameters and missing grants", async () => {
    const api = {
      get: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn(),
    };
    const base = {
      api,
      pluginPrefix: "/work-management",
      operations,
      operation: operations[0].key,
      permissions: ["work-management.work_orders.manage"],
      pathParameters,
      body,
    };
    await expect(
      dispatchPluginApiOperation({ ...base, operation: "work_orders.delete" }),
    ).rejects.toThrow(/not declared/);
    await expect(
      dispatchPluginApiOperation({
        ...base,
        pathParameters: { order_id: "not-a-uuid" },
      }),
    ).rejects.toThrow(/UUID/);
    await expect(
      dispatchPluginApiOperation({
        ...base,
        pathParameters: {
          ...pathParameters,
          extra: "123e4567-e89b-42d3-a456-426614174000",
        },
      }),
    ).rejects.toThrow(/Undeclared path parameter/);
    await expect(
      dispatchPluginApiOperation({
        ...base,
        body: { ...body, is_admin: true },
      }),
    ).rejects.toThrow(/Undeclared argument/);
    await expect(
      dispatchPluginApiOperation({ ...base, body: {} }),
    ).rejects.toThrow(/Missing required argument/);
    await expect(
      dispatchPluginApiOperation({ ...base, permissions: [] }),
    ).rejects.toThrow(/lacks the permission/);
    expect(api.post).not.toHaveBeenCalled();
  });

  it("keeps path parameters and request bodies separate in the SDK contract", () => {
    expect(toPluginOperationRequest({ pathParameters, body })).toEqual({
      pathParameters,
      body,
    });
    expect(() => toPluginOperationRequest({ args: body })).toThrow(
      /only pathParameters and body/,
    );
  });
});
