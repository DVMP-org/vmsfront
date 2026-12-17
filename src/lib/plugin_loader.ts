import electricity from "@/plugins/electricity";
import camera from "@/plugins/camera";
import enfoldWorkManagement from "@/plugins/enfold-work-management";
import { GENERATED_PLUGINS } from "@/plugins/generated/plugin-registry.generated";
import { getCookie } from "@/lib/cookies";
import { isPluginPath } from "./plugin-utils";
import { getSubdomain } from "./subdomain-utils";
import type { FrontendPlugin, LoadedPlugin, PluginRoute } from "@/types/plugin";
import { adminService } from "@/services/admin-service";
import type { PluginManifestData } from "@/types/plugin";

/**
 * All frontend plugins registered here
 *
 * To add a new plugin:
 * 1. Create a plugin directory in src/plugins/
 * 2. Export manifest.json and routes.js
 * 3. Import and add to this array
 *
 * @example
 * ```typescript
 * import myPlugin from "@/plugins/my-plugin";
 * const PLUGINS = [electricity, myPlugin];
 * ```
 */
function uniquePlugins(plugins: FrontendPlugin[]): FrontendPlugin[] {
  const seen = new Set<string>();
  return plugins.filter((plugin) => {
    const name = plugin.manifest?.name;
    if (!name || seen.has(name)) return false;
    seen.add(name);
    return true;
  });
}

// Core release reconciliation projects shipped plugins first; authored plugins
// remain available for local development and are deduplicated by manifest name.
const FRONTEND_PLUGINS = uniquePlugins([
  ...GENERATED_PLUGINS,
  electricity,
  camera,
  enfoldWorkManagement,
]);

/**
 * Backend plugin from API
 */
interface BackendPlugin {
  id: string;
  name: string;
  version: string;
  enabled: boolean;
  manifest?: PluginManifestData;
  [key: string]: any;
}

/**
 * Validates a plugin structure
 */
function validatePlugin(plugin: any): plugin is FrontendPlugin {
  if (!plugin) {
    console.error("Plugin is null or undefined");
    return false;
  }

  if (!plugin.manifest) {
    console.error("Plugin missing manifest");
    return false;
  }

  if (!plugin.manifest.name) {
    console.error("Plugin manifest missing name");
    return false;
  }

  if (!plugin.manifest.frontend) {
    console.error(`Plugin ${plugin.manifest.name} missing frontend config`);
    return false;
  }

  if (!plugin.manifest.frontend.basePath) {
    console.error(`Plugin ${plugin.manifest.name} missing basePath`);
    return false;
  }

  const hasAdminRoutes =
    Array.isArray(plugin.adminRoutes) && plugin.adminRoutes.length > 0;
  const hasResidentRoutes =
    Array.isArray(plugin.residentRoutes) && plugin.residentRoutes.length > 0;
  const hasBundledContributions =
    Object.keys(plugin.contributions?.routes ?? {}).length > 0 ||
    Object.keys(plugin.contributions?.widgets ?? {}).length > 0;

  if (!hasAdminRoutes && !hasResidentRoutes && !hasBundledContributions) {
    console.warn(`Plugin ${plugin.manifest.name} has no routes defined`);
  }

  return true;
}

const PLUGINS_CACHE_KEY = "enfold_plugins_cache";
const PLUGINS_CACHE_TIMESTAMP_KEY = "enfold_plugins_cache_timestamp";
const CACHE_DURATION_MS = 5 * 60 * 1000; // 5 minutes
const DEFAULT_ORGANIZATION_SLUG =
  process.env.NEXT_PUBLIC_DEFAULT_ORGANIZATION_SLUG || "";

function getPluginCacheScope(): string {
  return (
    getSubdomain() ||
    getCookie("selected-organization") ||
    DEFAULT_ORGANIZATION_SLUG ||
    "global"
  );
}

function getPluginCacheKey(): string {
  return `${PLUGINS_CACHE_KEY}:${getPluginCacheScope()}`;
}

function getPluginCacheTimestampKey(): string {
  return `${PLUGINS_CACHE_TIMESTAMP_KEY}:${getPluginCacheScope()}`;
}

/**
 * Gets cached plugins from localStorage
 * @returns Cached backend plugins or null if cache is invalid/expired
 */
function getCachedPlugins(): BackendPlugin[] | null {
  if (typeof window === "undefined") return null;

  try {
    const cachedData = localStorage.getItem(getPluginCacheKey());
    const cachedTimestamp = localStorage.getItem(getPluginCacheTimestampKey());

    if (!cachedData || !cachedTimestamp) {
      return null;
    }

    const timestamp = parseInt(cachedTimestamp, 10);
    const now = Date.now();

    // Check if cache is expired
    if (now - timestamp > CACHE_DURATION_MS) {
      localStorage.removeItem(getPluginCacheKey());
      localStorage.removeItem(getPluginCacheTimestampKey());
      return null;
    }

    const plugins = JSON.parse(cachedData) as BackendPlugin[];
    return Array.isArray(plugins) ? plugins : null;
  } catch (error) {
    console.error("Failed to read plugins cache:", error);
    // Clear invalid cache
    localStorage.removeItem(getPluginCacheKey());
    localStorage.removeItem(getPluginCacheTimestampKey());
    return null;
  }
}

/**
 * Caches plugins in localStorage
 * @param plugins Array of backend plugins to cache
 */
function setCachedPlugins(plugins: BackendPlugin[]): void {
  if (typeof window === "undefined") return;

  try {
    localStorage.setItem(getPluginCacheKey(), JSON.stringify(plugins));
    localStorage.setItem(getPluginCacheTimestampKey(), Date.now().toString());
  } catch (error) {
    console.error("Failed to cache plugins:", error);
    // If storage is full or unavailable, clear old cache and try again
    try {
      localStorage.removeItem(getPluginCacheKey());
      localStorage.removeItem(getPluginCacheTimestampKey());
      localStorage.setItem(getPluginCacheKey(), JSON.stringify(plugins));
      localStorage.setItem(getPluginCacheTimestampKey(), Date.now().toString());
    } catch (retryError) {
      console.error("Failed to cache plugins after retry:", retryError);
    }
  }
}

/**
 * Clears the plugins cache
 */
export function clearPluginsCache(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(getPluginCacheKey());
  localStorage.removeItem(getPluginCacheTimestampKey());
}

/**
 * Fetches enabled plugins from the backend API
 * @param useCache Whether to use cached data if available
 * @returns Array of enabled backend plugins
 */
async function fetchEnabledPlugins(
  useCache: boolean = true,
): Promise<BackendPlugin[]> {
  // Try to use cache first if requested
  if (useCache) {
    const cached = getCachedPlugins();
    if (cached) {
      // Return cached data immediately, but refresh in background
      fetchEnabledPlugins(false)
        .then((plugins) => {
          setCachedPlugins(plugins);
        })
        .catch(() => {
          // Silently fail background refresh
        });
      return cached;
    }
  }

  try {
    const response = await adminService.getPlugins();
    if (response.data && Array.isArray(response.data)) {
      // Only return enabled plugins
      const enabledPlugins = response.data.filter(
        (plugin: BackendPlugin) => plugin.enabled === true,
      );
      // Cache the result
      setCachedPlugins(enabledPlugins);
      return enabledPlugins;
    }
    return [];
  } catch (error) {
    console.error("Failed to fetch plugins from API:", error);
    // If API fails, try to return cached data as fallback
    if (useCache) {
      const cached = getCachedPlugins();
      if (cached) return cached;
    }
    // Return empty array on error - plugins won't load
    return [];
  }
}

/**
 * Returns Core-approved enabled plugin records and their bundled React modules.
 * Core declarations select exports; plugin code is part of the VMSFront build.
 */
export async function loadEnabledPluginRecords(): Promise<BackendPlugin[]> {
  return fetchEnabledPlugins(false);
}

/**
 * Matches frontend plugin with backend plugin by name
 * @param frontendPlugin Frontend plugin manifest
 * @param backendPlugins Array of backend plugins
 * @returns Matching backend plugin or null
 */
function matchPluginByName(
  frontendPlugin: { manifest: { name: string; version?: string } },
  backendPlugins: BackendPlugin[],
): BackendPlugin | null {
  return (
    backendPlugins.find(
      (backend) => backend.name === frontendPlugin.manifest.name,
    ) || null
  );
}

/**
 * Loads all registered plugins with validation
 * Filters to only include plugins that are enabled in the backend
 * @param useCache Whether to use cached plugins if available (default: true)
 * @returns Array of loaded plugins with normalized data
 */
export async function loadPlugins(
  useCache: boolean = true,
): Promise<LoadedPlugin[]> {
  // Fetch enabled plugins from backend (with caching)
  const enabledBackendPlugins = await fetchEnabledPlugins(useCache);

  // Match frontend plugins with backend plugins and filter to only enabled ones
  return FRONTEND_PLUGINS.filter(validatePlugin)
    .map((plugin) => {
      // Match with backend plugin
      const backendPlugin = matchPluginByName(plugin, enabledBackendPlugins);

      // Only include if plugin is enabled in backend
      if (!backendPlugin) {
        return null;
      }

      // Normalize basePath to always start with /
      const basePath = plugin.manifest.frontend.basePath.startsWith("/")
        ? plugin.manifest.frontend.basePath
        : `/${plugin.manifest.frontend.basePath}`;

      return {
        name: plugin.manifest.name,
        basePath,
        manifest: {
          ...plugin.manifest,
          // Core's validated manifest is authoritative for runtime contributions.
          // Local frontend metadata supplies routes and the host entry only.
          contributes: backendPlugin.manifest?.contributes,
          backendVersion: backendPlugin.version,
        },
        adminRoutes: plugin.adminRoutes,
        residentRoutes: plugin.residentRoutes,
        contributions: plugin.contributions,
        backendId: backendPlugin.id,
      } as LoadedPlugin;
    })
    .filter((plugin): plugin is LoadedPlugin => plugin !== null);
}

/**
 * Synchronous version for components that need immediate access
 * Returns empty array - use async loadPlugins() for actual data
 * @deprecated Use loadPlugins() async version instead
 */
export function loadPluginsSync(): LoadedPlugin[] {
  console.warn(
    "loadPluginsSync() is deprecated. Use async loadPlugins() instead.",
  );
  return [];
}

/**
 * Gets routes for a specific user type
 * @param plugin The loaded plugin
 * @param userType The user type ("admin" or "resident")
 * @returns Array of routes for the user type
 */
export function getPluginRoutesForUserType(
  plugin: LoadedPlugin,
  userType: "admin" | "resident",
): PluginRoute[] {
  if (
    userType === "admin" &&
    plugin.adminRoutes &&
    plugin.adminRoutes.length > 0
  ) {
    return plugin.adminRoutes;
  }
  if (
    userType === "resident" &&
    plugin.residentRoutes &&
    plugin.residentRoutes.length > 0
  ) {
    return plugin.residentRoutes;
  }

  return [];
}

/**
 * Finds a plugin by its path
 * @param path The path to search for
 * @returns The matching plugin or undefined
 */
export async function findPluginByPath(
  path: string,
): Promise<LoadedPlugin | undefined> {
  const plugins = await loadPlugins();
  return plugins.find((plugin) => isPluginPath(path, plugin.basePath));
}

/**
 * Gets a plugin by its name
 * @param name The plugin name
 * @returns The matching plugin or undefined
 */
export async function getPluginByName(
  name: string,
): Promise<LoadedPlugin | undefined> {
  const plugins = await loadPlugins();
  return plugins.find((plugin) => plugin.name === name);
}
