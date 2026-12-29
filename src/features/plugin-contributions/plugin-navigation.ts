import type { PluginRouteDeclaration } from "@dvmp-org/plugin-sdk";
import {
  buildPluginPath,
  extractRoutePath,
  isPluginPath,
  normalizeRoutePath,
} from "@/lib/plugin-utils";
import type { LoadedPlugin, PluginRoute } from "@/types/plugin";
import { routeSupportsDomain } from "./declared-routes";

export type PluginNavigationLayout = "site_admin" | "party";

export interface PluginNavigationRoute {
  key: string;
  label: string;
  /** Normalized route path relative to the plugin base path. */
  path: string;
  href: string;
  icon?: string;
}

export interface PluginNavigationMenu {
  key: string;
  label: string;
  icon?: string;
  routes: readonly PluginNavigationRoute[];
}

export interface PluginNavigationGroup {
  name: string;
  basePath: string;
  label: string;
  icon?: string;
  routes: readonly PluginNavigationRoute[];
  menus: readonly PluginNavigationMenu[];
}

export interface PluginNavigationContext {
  layout: PluginNavigationLayout;
  activePlugins: readonly string[];
  permissions: readonly string[];
  domain?: string | null;
}

export interface ActivePluginNavigation {
  pluginName: string;
  routeKey: string;
  menuKey?: string;
}

interface CompiledPluginRoute extends PluginNavigationRoute {
  layout: PluginNavigationLayout;
  permission?: string;
  domains?: string[];
  menu?: string;
  menuIcon?: string;
}

/**
 * Route declarations are immutable per loaded plugin, so compile and normalize
 * them once for repeated sidebar renders and remounts.
 */
const compiledRoutes = new WeakMap<
  LoadedPlugin,
  readonly CompiledPluginRoute[]
>();

function hasRouteParameters(path: string): boolean {
  return path.split("/").some((segment) => segment.startsWith(":"));
}

function permissionAllowed(
  permission: string | undefined,
  grants: readonly string[],
): boolean {
  if (!permission) return true;
  if (grants.includes("*") || grants.includes(permission)) return true;
  return grants.some(
    (grant) =>
      grant.endsWith(".*") && permission.startsWith(grant.slice(0, -1)),
  );
}

function canonicalLayout(layout: string): PluginNavigationLayout {
  return layout === "admin" || layout === "site_admin" ? "site_admin" : "party";
}

function legacyRoutes(
  plugin: LoadedPlugin,
  routes: readonly PluginRoute[] | undefined,
  layout: PluginNavigationLayout,
): CompiledPluginRoute[] {
  return (routes ?? []).flatMap((route) => {
    const path = normalizeRoutePath(route.path);
    if (hasRouteParameters(path)) return [];
    return [
      {
        key: `${plugin.name}:${layout}:${path || "root"}`,
        label: route.title || path || plugin.manifest.title || plugin.name,
        path,
        href: buildPluginPath(plugin.basePath, route.path),
        icon: route.icon,
        layout,
      },
    ];
  });
}

function compilePluginRoutes(
  plugin: LoadedPlugin,
): readonly CompiledPluginRoute[] {
  const cached = compiledRoutes.get(plugin);
  if (cached) return cached;

  const declared =
    plugin.manifest?.contributes?.routes ??
    (
      plugin.manifest as typeof plugin.manifest & {
        routes?: PluginRouteDeclaration[];
      }
    )?.routes;
  let routes: CompiledPluginRoute[];
  if (declared?.length) {
    routes = declared.flatMap((route: PluginRouteDeclaration) => {
      const path = normalizeRoutePath(route.path);
      if (hasRouteParameters(path)) return [];
      return [
        {
          key: route.key,
          label: route.title || route.key || path || "Route",
          path,
          href: buildPluginPath(plugin.basePath, route.path),
          icon: route.icon?.trim() || undefined,
          layout: canonicalLayout(route.layout),
          permission: route.permission,
          domains: route.domains,
          menu: route.menu?.trim() || undefined,
          menuIcon: route.menuIcon?.trim() || undefined,
        },
      ];
    });
  } else {
    routes = [
      ...legacyRoutes(plugin, plugin.adminRoutes, "site_admin"),
      ...legacyRoutes(plugin, plugin.residentRoutes, "party"),
    ];
  }

  compiledRoutes.set(plugin, routes);
  return routes;
}

/**
 * Build the sidebar tree for active Site plugins. Each plugin renders as a
 * section; routes that declare a menu become children of that root menu, and
 * routes without one remain direct section links.
 */
export function buildPluginNavigationGroups(
  plugins: readonly LoadedPlugin[],
  context: PluginNavigationContext,
): PluginNavigationGroup[] {
  if (!context.activePlugins.length || !plugins.length) return [];

  const activePlugins = new Set(context.activePlugins);
  const seenPlugins = new Set<string>();
  const groups: PluginNavigationGroup[] = [];

  for (const plugin of plugins) {
    if (
      !plugin?.name ||
      seenPlugins.has(plugin.name) ||
      !activePlugins.has(plugin.name)
    ) {
      continue;
    }
    seenPlugins.add(plugin.name);

    const routes = compilePluginRoutes(plugin).filter(
      (route) =>
        route.layout === context.layout &&
        permissionAllowed(route.permission, context.permissions) &&
        routeSupportsDomain(route.domains, context.domain),
    );
    if (!routes.length) continue;

    const directRoutes: PluginNavigationRoute[] = [];
    const menuRoutes = new Map<
      string,
      { icon?: string; routes: PluginNavigationRoute[] }
    >();
    for (const route of routes) {
      const navigationRoute = {
        key: route.key,
        label: route.label,
        path: route.path,
        href: route.href,
        icon: route.icon,
      };
      if (!route.menu) {
        directRoutes.push(navigationRoute);
        continue;
      }
      const existing = menuRoutes.get(route.menu);
      if (existing) {
        if (!existing.icon && route.menuIcon) existing.icon = route.menuIcon;
        existing.routes.push(navigationRoute);
      } else {
        menuRoutes.set(route.menu, {
          icon: route.menuIcon,
          routes: [navigationRoute],
        });
      }
    }

    groups.push({
      name: plugin.name,
      basePath: plugin.basePath,
      label:
        plugin.manifest.frontend?.menu?.label ??
        plugin.manifest.title ??
        plugin.name,
      icon: plugin.manifest.icon,
      routes: directRoutes,
      menus: Array.from(menuRoutes.entries()).map(([label, menu]) => ({
        key: `${plugin.name}:${label}`,
        label,
        ...(menu.icon ? { icon: menu.icon } : {}),
        routes: menu.routes,
      })),
    });
  }

  return groups;
}

/** Resolve the active plugin submenu route once for the current pathname. */
export function findActivePluginNavigation(
  groups: readonly PluginNavigationGroup[],
  pathname: string | null | undefined,
): ActivePluginNavigation | null {
  if (!pathname) return null;

  let active:
    | (ActivePluginNavigation & { pathLength: number })
    | null = null;
  for (const group of groups) {
    if (!isPluginPath(pathname, group.basePath)) continue;
    const relative = normalizeRoutePath(
      extractRoutePath(pathname, group.basePath),
    );
    const candidates: Array<{
      route: PluginNavigationRoute;
      menuKey?: string;
    }> = [
      ...group.routes.map((route) => ({ route })),
      ...group.menus.flatMap((menu) =>
        menu.routes.map((route) => ({ route, menuKey: menu.key })),
      ),
    ];
    for (const { route, menuKey } of candidates) {
      const matches =
        route.path === ""
          ? relative === ""
          : relative === route.path || relative.startsWith(`${route.path}/`);
      if (!matches) continue;
      if (!active || route.path.length > active.pathLength) {
        active = {
          pluginName: group.name,
          routeKey: route.key,
          ...(menuKey ? { menuKey } : {}),
          pathLength: route.path.length,
        };
      }
    }
  }

  if (!active) return null;
  return {
    pluginName: active.pluginName,
    routeKey: active.routeKey,
    ...(active.menuKey ? { menuKey: active.menuKey } : {}),
  };
}
