export type PluginSurface = "admin" | "workspace" | "access";
export interface PluginManifest {
    id: string;
    name: string;
    version: string;
    surfaces: PluginSurface[];
    permissions: string[];
}
/** Named extension points owned by the VMS host. Plugins cannot add slots. */
export type PluginWidgetSlot = "site.dashboard.attention" | "site.dashboard.my_work" | "site.work_order.summary";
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
}
/** Safe scope passed to plugin widgets; no identity or credentials. */
export interface PluginWidgetContext extends PluginScope {
}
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
    request<TResponse = unknown>(operation: string, request?: PluginOperationRequest): Promise<TResponse>;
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
    /** Route path relative to the plugin's declared basePath. Supports :params. */
    path: string;
    permission: string;
    layout: "admin" | "workspace";
    exportName: string;
}
export interface PluginRouteContribution extends PluginRouteDeclaration {
}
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
    error?: {
        code?: string;
        message: string;
    };
}
export type PluginWidgetFrameMessage = {
    type: "vms-plugin-widget:ready";
} | {
    type: "vms-plugin-widget:resize";
    height: number;
} | {
    type: "vms-plugin-widget:api-request";
    requestId: string;
    operation: string;
    pathParameters: Record<string, string>;
    body: Record<string, unknown>;
};
export type PluginWidgetHostMessage = {
    type: "vms-plugin-widget:init";
    protocolVersion: 1;
    plugin: string;
    widget: string;
    context: Readonly<PluginScope>;
} | {
    type: "vms-plugin-widget:api-result";
    requestId: string;
    ok: boolean;
    result?: unknown;
    error?: {
        code?: string;
        message: string;
    };
};
/** Create the SDK client used when a plugin executes behind the host MessagePort. */
export declare function createPluginApiClient(port: MessagePort, options?: {
    timeoutMs?: number;
}): PluginApiClient;
/** Typed widget identity helper for plugin manifest declarations. */
export declare function definePluginWidget<T extends PluginWidgetDeclaration>(declaration: T): T;
/** Workspace values accepted by the canonical vmscore plugin manifest parser. */
export type MobilePluginWorkspace = "site" | "party";
export type MobileNativeCapability = "camera" | "share" | "haptics" | "location" | "secureStorage";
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
    requires?: {
        native?: MobileNativeCapability[];
    };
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
