import type { PluginOperationRequest } from "@dvmp-org/plugin-sdk";
import type { PluginApiOperationDeclaration } from "@/types/plugin";

type ApiClient = {
  get<T = unknown>(
    url: string,
    config?: { params?: Record<string, unknown> },
  ): Promise<T>;
  post<T = unknown>(url: string, body?: unknown): Promise<T>;
  postIdempotent?<T = unknown>(url: string, body?: unknown): Promise<T>;
  put<T = unknown>(url: string, body?: unknown): Promise<T>;
  patch<T = unknown>(url: string, body?: unknown): Promise<T>;
  delete<T = unknown>(url: string, config?: { data?: unknown }): Promise<T>;
};

type PluginRequestSchema = PluginApiOperationDeclaration["request_schema"];
export type PluginApiOperation = PluginApiOperationDeclaration;

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Core wraps every successful JSON body; plugins receive the operation payload. */
function unwrapCoreEnvelope<TResponse>(value: unknown): TResponse {
  if (
    isRecord(value) &&
    value.success === true &&
    "status_code" in value &&
    "data" in value
  ) {
    return value.data as TResponse;
  }
  return value as TResponse;
}

function validateBody(
  schema: PluginRequestSchema,
  body: Record<string, unknown>,
) {
  const properties = schema.properties ?? {};
  const errors: string[] = [];
  for (const key of schema.required ?? []) {
    if (!Object.prototype.hasOwnProperty.call(body, key)) {
      errors.push(`Missing required argument '${key}'.`);
    }
  }
  for (const [key, value] of Object.entries(body)) {
    const property = properties[key];
    if (!property) {
      errors.push(`Undeclared argument '${key}'.`);
      continue;
    }
    const expectedType = property.type === "integer" ? "number" : property.type;
    const actualType = Array.isArray(value)
      ? "array"
      : value === null
        ? "null"
        : typeof value;
    if (expectedType && expectedType !== actualType) {
      errors.push(`Argument '${key}' must be ${String(property.type)}.`);
      continue;
    }
    if (property.type === "integer" && !Number.isInteger(value)) {
      errors.push(`Argument '${key}' must be an integer.`);
      continue;
    }
    if (typeof value === "string") {
      if (property.format === "uuid" && !uuidPattern.test(value)) {
        errors.push(`Argument '${key}' must be a UUID.`);
      }
      if (property.format === "date-time" && Number.isNaN(Date.parse(value))) {
        errors.push(`Argument '${key}' must be a date-time.`);
      }
      if (
        typeof property.minLength === "number" &&
        value.length < property.minLength
      ) {
        errors.push(`Argument '${key}' is too short.`);
      }
      if (
        typeof property.maxLength === "number" &&
        value.length > property.maxLength
      ) {
        errors.push(`Argument '${key}' is too long.`);
      }
    }
    if (typeof value === "number") {
      if (typeof property.minimum === "number" && value < property.minimum) {
        errors.push(`Argument '${key}' is below its minimum.`);
      }
      if (typeof property.maximum === "number" && value > property.maximum) {
        errors.push(`Argument '${key}' exceeds its maximum.`);
      }
    }
    if (Array.isArray(property.enum) && !property.enum.includes(value)) {
      errors.push(`Argument '${key}' is not an allowed value.`);
    }
  }
  return errors;
}

function buildOperationPath(
  pluginPrefix: string,
  operation: PluginApiOperationDeclaration,
  pathParameters: Record<string, string>,
) {
  const normalizedPrefix = pluginPrefix.replace(/\/$/, "");
  if (!/^\/[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*$/.test(normalizedPrefix)) {
    throw new Error("Plugin API prefix is invalid.");
  }
  if (
    operation.route.startsWith("/") ||
    operation.route.includes("\\") ||
    operation.route.includes("?") ||
    operation.route.includes("#") ||
    operation.route.includes("://") ||
    operation.route
      .split("/")
      .some((part) => part === "" || part === "." || part === "..")
  ) {
    throw new Error("Plugin operation route is invalid.");
  }
  const routeShape = operation.route.replace(/\{[a-z][a-z0-9_]*\}/g, "id");
  if (!/^[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*$/.test(routeShape)) {
    throw new Error("Plugin operation route contains an unsupported segment.");
  }

  const placeholders = [
    ...operation.route.matchAll(/\{([a-z][a-z0-9_]*)\}/g),
  ].map((match) => match[1]);
  const declared = Object.keys(operation.path_parameters);
  if (
    new Set(placeholders).size !== placeholders.length ||
    placeholders.length !== declared.length ||
    placeholders.some(
      (key) =>
        !Object.prototype.hasOwnProperty.call(operation.path_parameters, key),
    )
  ) {
    throw new Error("Plugin operation path parameters do not match its route.");
  }
  for (const extra of Object.keys(pathParameters)) {
    if (!placeholders.includes(extra)) {
      throw new Error(`Undeclared path parameter '${extra}'.`);
    }
  }
  let route = operation.route;
  for (const key of placeholders) {
    const value = pathParameters[key];
    const definition = operation.path_parameters[key];
    if (definition.type !== "string" || definition.format !== "uuid") {
      throw new Error(`Path parameter '${key}' has an unsupported schema.`);
    }
    if (!uuidPattern.test(value ?? "")) {
      throw new Error(`Path parameter '${key}' must be a UUID.`);
    }
    route = route.replace(`{${key}}`, encodeURIComponent(value));
  }
  return `${normalizedPrefix}/${route}`;
}

/** Dispatch one exact Core-declared API operation through VMSFront's apiClient. */
export async function dispatchPluginApiOperation<TResponse = unknown>({
  api,
  pluginPrefix,
  operations,
  operation: operationKey,
  pathParameters,
  body,
  permissions,
}: {
  api: ApiClient;
  pluginPrefix: string;
  operations: PluginApiOperationDeclaration[];
  operation: string;
  pathParameters: Record<string, string>;
  body: Record<string, unknown>;
  permissions: string[];
}): Promise<TResponse> {
  const operation = operations.find(
    (candidate) => candidate.key === operationKey,
  );
  if (!operation) {
    throw new Error(
      "This operation is not declared by the approved plugin manifest.",
    );
  }
  if (
    !permissions.includes("*") &&
    !permissions.includes(operation.capability)
  ) {
    throw new Error(
      "The active identity lacks the permission for this operation.",
    );
  }
  if (!isRecord(pathParameters)) {
    throw new Error("Operation path parameters must be an object.");
  }
  if (!isRecord(body)) {
    throw new Error("Operation body must be an object.");
  }
  const errors = validateBody(operation.request_schema, body);
  if (errors.length) throw new Error(errors.join(" "));
  const url = buildOperationPath(pluginPrefix, operation, pathParameters);

  if (operation.method === "GET") {
    const response = await api.get<TResponse>(url, {
      params: Object.fromEntries(
        Object.entries(body).map(([key, value]) => [
          key,
          typeof value === "string" ? value : JSON.stringify(value),
        ]),
      ),
    });
    return unwrapCoreEnvelope<TResponse>(response);
  }
  if (operation.method === "DELETE") {
    const response = await api.delete<TResponse>(url, { data: body });
    return unwrapCoreEnvelope<TResponse>(response);
  }
  if (operation.method === "POST") {
    const response =
      operation.idempotent && typeof api.postIdempotent === "function"
        ? await api.postIdempotent<TResponse>(url, body)
        : await api.post<TResponse>(url, body);
    return unwrapCoreEnvelope<TResponse>(response);
  }
  if (operation.method === "PUT") {
    const response = await api.put<TResponse>(url, body);
    return unwrapCoreEnvelope<TResponse>(response);
  }
  const response = await api.patch<TResponse>(url, body);
  return unwrapCoreEnvelope<TResponse>(response);
}

export function toPluginOperationRequest(
  value: unknown,
): PluginOperationRequest {
  if (value === undefined) return {};
  if (!isRecord(value)) throw new Error("Operation request must be an object.");
  const keys = Object.keys(value);
  if (keys.some((key) => key !== "pathParameters" && key !== "body")) {
    throw new Error("Operation requests accept only pathParameters and body.");
  }
  const pathParameters = value.pathParameters ?? {};
  const body = value.body ?? {};
  if (
    !isRecord(pathParameters) ||
    Object.values(pathParameters).some((entry) => typeof entry !== "string")
  ) {
    throw new Error("Operation path parameters must be string values.");
  }
  if (!isRecord(body)) throw new Error("Operation body must be an object.");
  return {
    pathParameters: pathParameters as Record<string, string>,
    body,
  };
}
