export type PluginSurface = "admin" | "workspace" | "access";
export interface PluginManifest {
    id: string;
    name: string;
    version: string;
    surfaces: PluginSurface[];
    permissions: string[];
}
export interface PluginHostContext {
    organizationId: string;
    organizationSlug: string;
    userId: string;
    permissions: string[];
}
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
