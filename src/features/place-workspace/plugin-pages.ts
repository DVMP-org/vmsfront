import type { ComponentType } from "react";
import type { PluginPageProps, PluginScope } from "@dvmp-org/plugin-sdk";

import { normalizePath } from "@/lib/plugin-utils";
import { GENERATED_PLUGINS } from "@/plugins/generated/plugin-registry.generated";
import type { PluginApiOperationDeclaration } from "@/types/plugin";

import type { PlaceContext } from "./api";
import { pluginWorkspaceSection } from "./navigation";

export interface PartyPluginPage {
  Component: ComponentType<PluginPageProps>;
  pluginId: string;
  pluginVersion: string;
  pluginPrefix: string;
  operations: PluginApiOperationDeclaration[];
  permissions: string[];
  scope: PluginScope;
  routeKey: string;
}

/**
 * Resolve the bundled React page for a party-workspace navigation section.
 *
 * The server owns which plugins are active and projects their validated
 * workspace routes and operations in `plugin_pages`. The host only matches a
 * navigation route to its declared route path and selects the release-bundled
 * component from the generated plugin registry, so no plugin component is
 * authored in VMSFront.
 */
export function resolvePartyPluginPage(
  context: PlaceContext,
  section: string,
): PartyPluginPage | null {
  const navigation = pluginWorkspaceSection(context, section);
  if (!navigation) return null;

  const page = (context.plugin_pages ?? []).find(
    (entry) => entry.plugin === navigation.plugin,
  );
  if (!page) return null;

  const targetPath = normalizePath(navigation.route);
  const route = page.routes.find(
    (candidate) =>
      candidate.layout === "workspace" &&
      normalizePath(candidate.path) === targetPath,
  );
  if (!route) return null;

  const frontendPlugin = GENERATED_PLUGINS.find(
    (plugin) => plugin.manifest.name === navigation.plugin,
  );
  const Component = frontendPlugin?.contributions?.routes?.[route.key];
  if (!Component) return null;

  const operations = page.operations ?? [];
  const organizationId =
    context.organization_id ?? context.relationships[0]?.organization_id ?? "";

  return {
    Component,
    pluginId: page.plugin_id || page.plugin,
    pluginVersion: page.version || "",
    pluginPrefix: page.prefix || `/${page.plugin}`,
    operations,
    // The server projection is the party's grant: only operations declared by
    // an active Site plugin are mounted, and each plugin route still
    // authorizes its own Place/Party scope.
    permissions: operations.map((operation) => operation.capability),
    scope: {
      organizationId,
      siteId: context.site_id ?? undefined,
      placeId: context.place.id,
      domain: context.effective_use_case,
    },
    routeKey: route.key,
  };
}
