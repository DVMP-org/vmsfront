export type PluginSurface = "admin" | "workspace" | "access";

export interface PluginManifest {
  id: string;
  name: string;
  version: string;
  surfaces: PluginSurface[];
  permissions: string[];
}

/** Named extension points owned by the VMS host. Plugins cannot add slots. */
export type PluginWidgetSlot =
  | "site.dashboard.attention"
  | "site.dashboard.my_work"
  | "site.dashboard.after_metrics"
  | "site.dashboard.after_insights"
  | "site.work_order.summary";

/** Declarative widget metadata returned in a Core-validated plugin manifest. */
export interface PluginWidgetDeclaration {
  key: string;
  title: string;
  slot: PluginWidgetSlot;
  permission: string;
  workspace?: "site";
  domains?: string[];
  /** Core-issued immutable artifact reference. A URL or source code is never accepted. */
  artifact?: PluginWidgetArtifactReference;
}

export interface PluginWidgetArtifactReference {
  id: string;
  version: string;
  sha256: string;
  /** Build metadata only. The host never navigates to this path. */
  path?: string;
}

export type PluginSlot = PluginWidgetSlot;

export interface PluginWidgetContribution extends PluginWidgetDeclaration {
  exportName?: string;
}

export interface PluginScope {
  organizationId: string;
  siteId?: string;
  placeId?: string;
  persona?: string;
  domain?: "residential" | "commercial" | "hospitality" | "mixed_use";
}

/** Safe scope passed to plugin widgets; no identity or credentials. */
export interface PluginWidgetContext extends PluginScope {}

/** Host-only scope used to decide whether a contribution can mount. */
export interface PluginWidgetHostContext extends PluginWidgetContext {
  userId: string;
  permissions: string[];
  activePlugins: string[];
}

export interface PluginOperationRequest {
  pathParameters?: Record<string, string>;
  body?: Record<string, unknown>;
}

/** Host-provided API surface. It exposes operations, never bearer credentials. */
export interface PluginApiClient {
  request<TResponse = unknown>(
    operation: string,
    request?: PluginOperationRequest,
  ): Promise<TResponse>;
  close(): void;
}

export interface PluginHostContext {
  pluginId: string;
  pluginVersion: string;
  scope: Readonly<PluginScope>;
  api: PluginApiClient;
}

export interface PluginWidgetProps {
  context: PluginHostContext;
}

/** A plugin-owned React page mounted at a declared host route. */
export interface PluginRouteDeclaration {
  key: string;
  title: string;
  /** Absolute host path such as /work-orders/tasks. Supports :params. */
  path: string;
  permission: string;
  layout: "admin" | "workspace";
  exportName: string;
  artifact?: PluginWidgetArtifactReference;
}

export interface PluginRouteContribution extends PluginRouteDeclaration {}

export interface PluginPageProps extends PluginWidgetProps {
  params: Readonly<Record<string, string>>;
}

export interface PluginApiRequestMessage {
  type: "vms-plugin-widget:api-request";
  requestId: string;
  operation: string;
  pathParameters: Record<string, string>;
  body: Record<string, unknown>;
}

export interface PluginApiResultMessage<TResponse = unknown> {
  type: "vms-plugin-widget:api-result";
  requestId: string;
  ok: boolean;
  result?: TResponse;
  error?: { code?: string; message: string };
}

export type PluginWidgetFrameMessage =
  | { type: "vms-plugin-widget:ready" }
  | { type: "vms-plugin-widget:resize"; height: number }
  | {
      type: "vms-plugin-widget:api-request";
      requestId: string;
      operation: string;
      pathParameters: Record<string, string>;
      body: Record<string, unknown>;
    };

export type PluginWidgetHostMessage =
  | {
      type: "vms-plugin-ui:connect";
      protocolVersion: 1;
      plugin: { id: string; version: string };
      contribution: { kind: "route" | "widget"; key: string };
      context: Readonly<PluginScope>;
      params?: Readonly<Record<string, string>>;
    }
  | {
      type: "vms-plugin-widget:api-result";
      requestId: string;
      ok: boolean;
      result?: unknown;
      error?: { code?: string; message: string };
    };

let requestSequence = 0;

/** Create the SDK client used when a plugin executes behind the host MessagePort. */
export function createPluginApiClient(
  port: MessagePort,
  options: { timeoutMs?: number } = {},
): PluginApiClient {
  if (
    !port ||
    typeof port.postMessage !== "function" ||
    typeof port.addEventListener !== "function"
  ) {
    throw new TypeError("A host-provided MessagePort is required.");
  }
  const timeoutMs = options.timeoutMs ?? 15_000;
  const pending = new Map<
    string,
    {
      resolve: (value: unknown) => void;
      reject: (error: Error) => void;
      timer: ReturnType<typeof setTimeout>;
    }
  >();
  const receive = (event: MessageEvent<PluginApiResultMessage>) => {
    const message = event.data;
    if (
      message?.type !== "vms-plugin-widget:api-result" ||
      typeof message.requestId !== "string"
    ) {
      return;
    }
    const request = pending.get(message.requestId);
    if (!request) return;
    pending.delete(message.requestId);
    clearTimeout(request.timer);
    if (message.ok === false || message.error) {
      request.reject(
        Object.assign(
          new Error(message.error?.message || "Plugin API request failed."),
          { code: message.error?.code },
        ),
      );
    } else {
      request.resolve(message.result);
    }
  };
  port.addEventListener("message", receive as EventListener);
  port.start?.();

  return Object.freeze({
    request<TResponse = unknown>(
      operation: string,
      request: PluginOperationRequest = {},
    ): Promise<TResponse> {
      if (typeof operation !== "string" || !operation.trim()) {
        return Promise.reject(
          new TypeError("A declared operation key is required."),
        );
      }
      if (!request || typeof request !== "object" || Array.isArray(request)) {
        return Promise.reject(new TypeError("Operation request must be an object."));
      }
      if (
        Object.keys(request).some(
          (key) => key !== "pathParameters" && key !== "body",
        )
      ) {
        return Promise.reject(
          new TypeError("Operation requests accept only pathParameters and body."),
        );
      }
      const pathParameters = request.pathParameters ?? {};
      const body = request.body ?? {};
      if (
        !pathParameters ||
        typeof pathParameters !== "object" ||
        Array.isArray(pathParameters) ||
        Object.values(pathParameters).some((value) => typeof value !== "string")
      ) {
        return Promise.reject(
          new TypeError("Path parameters must be string values."),
        );
      }
      if (!body || typeof body !== "object" || Array.isArray(body)) {
        return Promise.reject(new TypeError("Operation body must be an object."));
      }
      const requestId = `plugin-api-${++requestSequence}`;
      const message: PluginApiRequestMessage = {
        type: "vms-plugin-widget:api-request",
        requestId,
        operation,
        pathParameters,
        body,
      };
      return new Promise<TResponse>((resolve, reject) => {
        const timer = setTimeout(() => {
          pending.delete(requestId);
          reject(new Error("The host API request timed out."));
        }, timeoutMs);
        pending.set(requestId, {
          resolve: (value) => resolve(value as TResponse),
          reject,
          timer,
        });
        try {
          port.postMessage(message);
        } catch (error) {
          clearTimeout(timer);
          pending.delete(requestId);
          reject(error instanceof Error ? error : new Error("API request failed."));
        }
      });
    },
    close() {
      port.removeEventListener("message", receive as EventListener);
      for (const request of pending.values()) {
        clearTimeout(request.timer);
        request.reject(new Error("The host API bridge was closed."));
      }
      pending.clear();
    },
  });
}

/** Typed widget identity helper for plugin manifest declarations. */
export function definePluginWidget<T extends PluginWidgetDeclaration>(
  declaration: T,
): T {
  return declaration;
}

/** Workspace values accepted by the canonical vmscore plugin manifest parser. */
export type MobilePluginWorkspace = "site" | "party";

export type MobileNativeCapability =
  | "camera"
  | "share"
  | "haptics"
  | "location"
  | "secureStorage";

export interface MobileContributionDeclarationBase {
  workspace?: MobilePluginWorkspace;
  workspaces?: MobilePluginWorkspace[];
  permission?: string;
  domains?: string[];
  native?: MobileNativeCapability[];
}

export interface MobileScreenDeclaration extends MobileContributionDeclarationBase {
  key: string;
  title: string;
  route: string;
  workspace: MobilePluginWorkspace;
  placement?: "service" | "tab" | "settings";
}

export interface MobileHomeDeclaration extends MobileContributionDeclarationBase {
  key: string;
  workspace: MobilePluginWorkspace;
  kind: "metric" | "action" | "notice";
  label: string;
  route: string;
  metric?: string;
  priority?: number;
}

export interface MobileQuickActionDeclaration extends MobileContributionDeclarationBase {
  key: string;
  label: string;
  route: string;
  permission: string;
}

export interface MobileServiceDeclaration extends MobileContributionDeclarationBase {
  key: string;
  label: string;
  route: string;
  permission: string;
  description?: string;
}

export interface MobileNotificationDeclaration extends MobileContributionDeclarationBase {
  kind: string;
  route: string;
}

export interface MobileDeepLinkDeclaration extends MobileContributionDeclarationBase {
  path: string;
  screen: string;
}

/** Raw `contributes.mobile` declaration, validated server-side by vmscore. */
export interface MobilePluginManifest {
  minClientVersion?: string;
  workspaces?: MobilePluginWorkspace[];
  screens?: MobileScreenDeclaration[];
  home?: MobileHomeDeclaration[];
  quickActions?: MobileQuickActionDeclaration[];
  services?: MobileServiceDeclaration[];
  notifications?: MobileNotificationDeclaration[];
  deepLinks?: MobileDeepLinkDeclaration[];
  requires?: { native?: MobileNativeCapability[] };
}

/** Normalized mobile declaration returned inside a workspace context response. */
export interface MobileWorkspaceContribution {
  plugin: string;
  key: string;
  kind: "screen" | "home" | "quickAction" | "service" | "notification" | "deepLink";
  label?: string | null;
  route: string;
  permission?: string | null;
  workspace: MobilePluginWorkspace;
  domains: string[];
  metric?: string | null;
  priority?: number | null;
  min_client_version?: string | null;
  native_requirements: MobileNativeCapability[];
  ready: boolean;
}
