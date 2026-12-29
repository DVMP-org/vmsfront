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

/** A widget occupies half or all of the host's 12-column overview grid. */
export type PluginWidgetGridSpan = 6 | 12;

/** Declarative widget metadata returned in a Core-validated plugin manifest. */
export interface PluginWidgetDeclaration {
  key: string;
  title: string;
  slot: PluginWidgetSlot;
  permission: string;
  workspace?: "site";
  domains?: string[];
  /** Defaults to 12 (full row). The host fills rows without orphaned columns. */
  grid_span?: PluginWidgetGridSpan;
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
  /**
   * Resolves a plugin route path, relative to the plugin's base path, to the
   * host URL that renders it. Plugin links and attention routes must go through
   * the host so site and party layouts keep their own URL shapes.
   */
  href?: (routePath: string) => string;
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
  domains?: string[];
  /** Optional host allowlisted Lucide icon name for the sidebar route. */
  icon?: string;
  /** Optional sidebar root menu label; routes sharing it become its children. */
  menu?: string;
  /** Optional host allowlisted Lucide icon name for the shared root menu. */
  menuIcon?: string;
}

export interface PluginRouteContribution extends PluginRouteDeclaration {}

export interface PluginPageProps extends PluginWidgetProps {
  params: Readonly<Record<string, string>>;
}

/** Typed widget identity helper for plugin manifest declarations. */
export function definePluginWidget<T extends PluginWidgetDeclaration>(
  declaration: T,
): T {
  const span = declaration.grid_span;
  if (
    span !== undefined &&
    (typeof span !== "number" ||
      !Number.isInteger(span) ||
      (span !== 6 && span !== 12))
  ) {
    throw new RangeError("Plugin widget grid_span must be 6 or 12.");
  }
  return declaration;
}

/** Workspace values accepted by the canonical vmscore plugin manifest parser. */
export type MobilePluginWorkspace = "site" | "party";

export type MobileNativeCapability =
  "camera" | "share" | "haptics" | "location" | "secureStorage";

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
  kind:
    "screen" | "home" | "quickAction" | "service" | "notification" | "deepLink";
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
