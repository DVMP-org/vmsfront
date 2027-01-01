"use client";

import { useState, useEffect, useMemo, useCallback, useRef, memo } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import {
  BarChart3,
  Building2,
  LayoutGrid,
  Shield,
  Scan,
  Activity,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  X,
  UserCog,
  Puzzle,
  Palette,
  FolderTree,
  Compass,
  Map as MapIcon,
} from "lucide-react";
import { Button } from "../ui/Button";
import { Skeleton } from "../ui/Skeleton";
import { useAppStore } from "@/store/app-store";
import { loadPlugins } from "@/lib/plugin_loader";
import type { LoadedPlugin } from "@/types/plugin";
import { findPluginRouteAndType } from "@/lib/plugin-utils";
import { withSite } from "@/lib/site-context";
import { useWorkspaceContext } from "@/features/context/use-workspace-context";
import { workspacePermissions } from "@/features/context/api";
import {
  buildPluginNavigationGroups,
  findActivePluginNavigation,
  type PluginNavigationGroup,
  type PluginNavigationLayout,
  type PluginNavigationRoute,
} from "@/features/plugin-contributions/plugin-navigation";
import {
  pluginMenuIcon,
  pluginRouteIcon,
  pluginSectionIcon,
} from "@/features/plugin-contributions/plugin-icons";
import { canOpenManagementDashboard } from "@/features/workspaces/catalog";
import { pageGuideForPath } from "@/features/workspace-guide/pageGuides";
import { workspaceGuideKey } from "@/features/workspace-guide/state";
import { useWorkspaceGuideUi } from "@/features/workspace-guide/store";
import { contextualAdminLinks } from "@/config/admin-routes";
import { WorkspaceSwitcher } from "./WorkspaceSwitcher";

interface SidebarProps {
  type: "resident" | "admin";
  onMobileClose?: () => void;
}

function NavigationSkeleton({
  collapsed,
  isMobile,
}: {
  collapsed: boolean;
  isMobile: boolean;
}) {
  const groups = [3, 4, 3];
  const showLabels = isMobile || !collapsed;

  return (
    <div
      role="status"
      aria-label="Loading workspace navigation"
      aria-busy="true"
      className="space-y-4"
    >
      {groups.map((rowCount, groupIndex) => (
        <div key={groupIndex} className="space-y-1.5">
          {showLabels ? <Skeleton className="mb-2 ml-3 h-2.5 w-20" /> : null}
          {Array.from({ length: rowCount }).map((_, rowIndex) => (
            <div
              key={rowIndex}
              className={cn(
                "flex h-10 items-center gap-3 rounded-[var(--vms-radius-control)] px-3",
                !showLabels && "justify-center px-2",
              )}
            >
              <Skeleton className="h-4 w-4 shrink-0" />
              {showLabels ? (
                <Skeleton
                  className={cn("h-3", rowIndex % 2 === 0 ? "w-28" : "w-36")}
                />
              ) : null}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

// Personal Place navigation is owned by PlaceWorkspaceShell. Keep the shared
// account link for plugin shells that still use the resident layout identifier.
const accountLinks = [
  { href: "/profile?context=resident", label: "Profile", icon: UserCog },
];

const EMPTY_PLUGIN_NAMES: readonly string[] = [];

const SidebarLink = memo(function SidebarLink({
  link,
  isActive,
  collapsed,
  isMobile,
  isAdmin,
  onClick,
}: {
  link: any;
  isActive: boolean;
  collapsed: boolean;
  isMobile: boolean;
  isAdmin: boolean;
  onClick: () => void;
}) {
  const Icon = link.icon;

  return (
    <Link
      href={link.href}
      onClick={onClick}
      aria-current={isActive ? "page" : undefined}
      className={cn(
        "flex min-h-11 items-center rounded-[var(--vms-radius-control)] text-sm font-medium transition-colors duration-[var(--vms-motion)] lg:min-h-10",
        "group relative mt-0.5",
        isMobile || !collapsed ? "gap-3 px-3 py-2" : "justify-center px-2 py-2",
        isActive
          ? isAdmin
            ? "font-semibold text-[var(--vms-ink)]"
            : "bg-[var(--vms-coral-soft)] font-semibold text-[var(--vms-focus)]"
          : "text-[var(--vms-ink-muted)] hover:bg-[var(--vms-surface-subtle)] hover:text-[var(--vms-ink)]",
      )}
      title={collapsed && !isMobile ? link.label : undefined}
    >
      {isActive ? (
        <span
          aria-hidden="true"
          className="absolute left-0 h-3/5 w-0.5 rounded-full bg-[var(--vms-active-accent)]"
        />
      ) : null}

      <Icon
        className={cn(
          "h-[18px] w-[18px] flex-shrink-0",
          isActive && !isAdmin ? "text-[var(--vms-focus)]" : "",
        )}
      />

      {(isMobile || !collapsed) && (
        <span
          className={cn(
            "min-w-0 flex-1 line-clamp-2 break-words leading-5",
            isActive && "font-semibold",
          )}
        >
          {link.label}
        </span>
      )}

      {collapsed && !isMobile && (
        <div className="pointer-events-none absolute left-full z-[100] ml-3 translate-x-1 whitespace-nowrap rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-[var(--vms-surface)] px-2.5 py-1.5 text-xs font-semibold text-[var(--vms-ink)] opacity-0 shadow-[var(--vms-shadow-overlay)] transition-[opacity,transform] duration-[var(--vms-motion)] group-hover:translate-x-0 group-hover:opacity-100">
          {link.label}
        </div>
      )}
    </Link>
  );
});

export const Sidebar: React.FC<SidebarProps> = memo(function Sidebar({
  type,
  onMobileClose,
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [expandedMenus, setExpandedMenus] = useState<Set<string>>(new Set());
  const [plugins, setPlugins] = useState<LoadedPlugin[]>([]);
  const pathname = usePathname();
  const collapsedPreference = useRef(false);
  const [preferencesLoadedFor, setPreferencesLoadedFor] = useState<
    string | null
  >(null);
  const { selectedResidency, selectedSite, organization } = useAppStore();
  const workspaceContext = useWorkspaceContext();
  const requestOpenWorkspaceGuide = useWorkspaceGuideUi(
    (state) => state.requestOpen,
  );
  const requestPageGuide = useWorkspaceGuideUi(
    (state) => state.requestPageGuide,
  );
  const preferenceKey = organization?.id
    ? `vms.sidebar.preferences:${organization.id}:${type}`
    : null;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted || !preferenceKey) return;

    try {
      const stored = window.localStorage.getItem(preferenceKey);
      const preferences = stored
        ? (JSON.parse(stored) as {
            collapsed?: unknown;
            expandedMenus?: unknown;
          })
        : {};
      const savedCollapsed =
        typeof preferences.collapsed === "boolean"
          ? preferences.collapsed
          : false;
      const savedMenus = Array.isArray(preferences.expandedMenus)
        ? preferences.expandedMenus.filter(
            (item): item is string => typeof item === "string",
          )
        : [];
      collapsedPreference.current = savedCollapsed;
      setCollapsed(window.innerWidth < 1024 ? false : savedCollapsed);
      setExpandedMenus(new Set(savedMenus));
    } catch {
      collapsedPreference.current = false;
      setCollapsed(false);
      setExpandedMenus(new Set());
    }

    setPreferencesLoadedFor(preferenceKey);
  }, [mounted, preferenceKey]);

  useEffect(() => {
    if (!mounted || !preferenceKey || preferencesLoadedFor !== preferenceKey) {
      return;
    }

    try {
      window.localStorage.setItem(
        preferenceKey,
        JSON.stringify({
          collapsed: collapsedPreference.current,
          expandedMenus: [...expandedMenus],
        }),
      );
    } catch {
      // Navigation still works if this browser blocks local storage.
    }
  }, [
    expandedMenus,
    collapsed,
    mounted,
    preferenceKey,
    preferencesLoadedFor,
  ]);

  // Helper to determine active state consistently
  const isLinkActive = useCallback(
    (href: string) => {
      if (!pathname || !href) return false;
      const target = href.split("?")[0];
      return (
        pathname === target ||
        (target !== "/admin" && pathname.startsWith(target + "/"))
      );
    },
    [pathname],
  );

  // Load plugins from cache first, then refresh from API in background
  useEffect(() => {
    let isMounted = true;
    let hasSetInitialPlugins = false;

    // Load cached plugins immediately for instant rendering
    loadPlugins(true)
      .then((loadedPlugins) => {
        if (isMounted && !hasSetInitialPlugins) {
          setPlugins(loadedPlugins);
          hasSetInitialPlugins = true;
        }
      })
      .catch((error) => {
        console.error("Sidebar: Failed to load cached plugins:", error);
        // Try to load from API without cache
        return loadPlugins(false);
      })
      .then((loadedPlugins) => {
        // Only update if plugins have changed and we're still mounted
        if (loadedPlugins && isMounted) {
          setPlugins((prevPlugins) => {
            // Only update if the plugins actually changed (by comparing names)
            const prevNames = new Set(prevPlugins.map((p) => p.name));
            const newNames = new Set(loadedPlugins.map((p) => p.name));

            if (
              prevNames.size !== newNames.size ||
              Array.from(prevNames).some((name) => !newNames.has(name))
            ) {
              return loadedPlugins;
            }
            return prevPlugins;
          });
        }
      })
      .catch((error) => {
        console.error("Sidebar: Failed to load plugins:", error);
        if (isMounted && !hasSetInitialPlugins) {
          setPlugins([]);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  // Determine actual type based on which plugin routes array contains the active route
  // This ensures we show the correct sidebar based on the plugin's route definitions
  const actualType = useMemo<"resident" | "admin">(() => {
    // For non-plugin routes, use the type prop
    if (!pathname?.startsWith("/plugins/") || plugins.length === 0) {
      return type;
    }

    for (const plugin of plugins) {
      const result = findPluginRouteAndType(pathname, plugin);
      if (result) {
        return result.layoutType;
      }
    }

    return type;
  }, [pathname, type, plugins]);

  const searchParams = useSearchParams();
  const urlSiteId = searchParams?.get("site_id") || searchParams?.get("site");
  const activeSiteId = urlSiteId || selectedSite?.id;

  const formatAdminHref = useCallback(
    (href: string) => {
      return actualType === "admin" ? withSite(href, activeSiteId) : href;
    },
    [actualType, activeSiteId],
  );

  const guideLookup = useMemo(
    () => ({
      useCase: workspaceContext.data?.effective_use_case ?? null,
      modules: workspaceContext.data?.modules,
    }),
    [workspaceContext.data?.effective_use_case, workspaceContext.data?.modules],
  );

  const triggerPageGuideForHref = useCallback(
    (href: string | null | undefined) => {
      if (actualType !== "admin" || !href) return;
      const formatted = formatAdminHref(href);
      if (!pageGuideForPath(formatted, guideLookup)) return;
      requestPageGuide(formatted, { auto: true });
    },
    [actualType, formatAdminHref, requestPageGuide, guideLookup],
  );

  const currentPageGuide =
    actualType === "admin" ? pageGuideForPath(pathname, guideLookup) : null;

  const workspaceGrants = useMemo(
    () => workspacePermissions(workspaceContext.data),
    [workspaceContext.data],
  );
  const activePluginNames = useMemo(
    () => workspaceContext.data?.active_plugins ?? EMPTY_PLUGIN_NAMES,
    [workspaceContext.data?.active_plugins],
  );
  const navigationLayout = useMemo<PluginNavigationLayout>(
    () => (actualType === "admin" ? "site_admin" : "party"),
    [actualType],
  );

  // Installing a plugin for the organization only makes it eligible. The Site
  // decides where it runs, so the shell follows the server's active_plugins
  // list instead of every loaded frontend package. The compiled route tree is
  // shared across renders and only recomputed when plugin/context inputs move.
  const pluginGroups = useMemo(
    () =>
      buildPluginNavigationGroups(plugins, {
        layout: navigationLayout,
        activePlugins: activePluginNames,
        permissions: workspaceGrants,
        domain: workspaceContext.data?.effective_use_case ?? null,
      }),
    [
      plugins,
      navigationLayout,
      activePluginNames,
      workspaceGrants,
      workspaceContext.data?.effective_use_case,
    ],
  );

  const links = useMemo(() => {
    let baseLinks =
      actualType === "resident"
        ? accountLinks
        : contextualAdminLinks(
            workspaceContext.isError
              ? undefined
              : workspaceContext.data?.modules,
            workspaceContext.data?.module_groups,
            workspaceContext.data?.effective_use_case ?? undefined,
          );

    const managementDashboardAvailable = canOpenManagementDashboard(
      selectedSite?.id,
      workspaceContext.data?.management?.is_administrator,
    );

    if (actualType === "admin") {
      const workspaceGrants = workspacePermissions(workspaceContext.data);
      const workspaceAllows = (permission?: string | string[]) => {
        if (!permission) return true;
        const permissions = Array.isArray(permission)
          ? permission
          : [permission];
        return permissions.some((required) =>
          workspaceGrants.some((grant) => {
            if (grant === "*") return true;
            if (grant.endsWith(".*")) {
              return required.startsWith(grant.slice(0, -1));
            }
            return grant === required;
          }),
        );
      };
      baseLinks = baseLinks.filter(
        (link: any) => link.href !== "/admin" || managementDashboardAvailable,
      );
      // Site navigation is derived exclusively from Site RBAC. Organization
      // grants must not leak into this management shell.
      if (!mounted || workspaceContext.isPending) {
        return baseLinks.filter(
          (link: any) => !link.permission && !link.managementOnly,
        );
      }

      if (!workspaceContext.data?.management?.is_administrator) {
        return baseLinks.filter(
          (link: any) => !link.permission && !link.managementOnly,
        );
      }

      baseLinks = baseLinks
        .filter((link: any) => {
          if (
            link.managementOnly &&
            !workspaceContext.data?.management?.is_administrator
          )
            return false;
          if (!link.permission) return true;
          return workspaceAllows(link.permission);
        })
        .map((link: any) => {
          const l = link as any;
          if (!l.children) return link;
          return {
            ...link,
            children: l.children.filter((child: any) => {
              if (!child.permission) return true;
              return workspaceAllows(child.permission);
            }),
          };
        })
        .filter((link: any) => {
          const l = link as any;
          return l.href || (l.children && l.children.length > 0);
        });
    }

    // Deduplicate links by href
    const seenHrefs = new Set<string>();
    return baseLinks.filter((link) => {
      if (seenHrefs.has(link.href)) return false;
      seenHrefs.add(link.href);
      return true;
    });
  }, [
    actualType,
    mounted,
    selectedSite,
    workspaceContext.data,
    workspaceContext.isError,
    workspaceContext.isPending,
  ]);
  // Flatten and sort links for precise matching
  const activeLink = useMemo(() => {
    if (!pathname) return null;

    const flattened: any[] = [];
    links.forEach((l) => {
      const linkItem = l as any;
      flattened.push(linkItem);
      if (linkItem.children) flattened.push(...linkItem.children);
    });

    // Sort by length descending to match most specific route first
    const sorted = [...flattened].sort(
      (a, b) => (b.href?.length || 0) - (a.href?.length || 0),
    );
    return (
      sorted.find((l) => {
        if (!l.href) return false;
        const target = l.href.split("?")[0];
        return (
          pathname === target ||
          (target !== "/admin" && pathname.startsWith(target + "/"))
        );
      }) || null
    );
  }, [links, pathname]);
  const showNavigationSkeleton =
    actualType === "admin" &&
    workspaceContext.isPending &&
    !workspaceContext.data;

  // Auto-collapse on smaller screens, but keep sidebar visible
  useEffect(() => {
    const checkScreenSize = () => {
      const mobile = window.innerWidth < 1024;
      setIsMobile(mobile);
      // Mobile always shows the expanded layout. Keep the desktop preference
      // so returning to a wide viewport restores the operator's chosen width.
      setCollapsed(mobile ? false : collapsedPreference.current);
    };

    checkScreenSize();
    window.addEventListener("resize", checkScreenSize);
    return () => window.removeEventListener("resize", checkScreenSize);
  }, []);

  const toggleCollapse = () => {
    if (!isMobile) {
      const next = !collapsed;
      collapsedPreference.current = next;
      setCollapsed(next);
    }
  };

  const handleLinkClick = () => {
    // Close mobile sidebar when link is clicked
    if (isMobile && onMobileClose) {
      onMobileClose();
    }
  };

  const toggleMenu = (label: string) => {
    setExpandedMenus((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(label)) {
        newSet.delete(label);
      } else {
        newSet.add(label);
      }
      return newSet;
    });
  };

  const activePluginNavigation = useMemo(
    () => findActivePluginNavigation(pluginGroups, pathname),
    [pluginGroups, pathname],
  );

  // Auto-expand the plugin that owns the current route, plus the matching
  // admin menu group. Functional updates keep the effect independent of toggle
  // state, so a user can still collapse the active group.
  useEffect(() => {
    if (!pathname || (pluginGroups.length === 0 && links.length === 0)) return;

    if (activePluginNavigation?.menuKey) {
      setExpandedMenus((previous) => {
        if (previous.has(activePluginNavigation.menuKey!)) return previous;
        const next = new Set(previous);
        next.add(activePluginNavigation.menuKey!);
        return next;
      });
    }

    if (actualType === "admin") {
      const activeMenu = links.find((link: any) =>
        link.children?.some((child: any) => child.href === activeLink?.href),
      ) as { label?: string } | undefined;
      if (activeMenu?.label) {
        setExpandedMenus((previous) => {
          if (previous.has(activeMenu.label!)) return previous;
          const next = new Set(previous);
          next.add(activeMenu.label!);
          return next;
        });
      }
    }
  }, [
    pathname,
    actualType,
    pluginGroups,
    activePluginNavigation,
    links,
    activeLink?.href,
  ]);

  const renderLink = (
    link: any,
    index: number,
    siblings: any[],
  ) => {

            const Icon = link.icon;
            const isParentActive =
              activeLink?.href === link.href ||
              link.children?.some(
                (child: any) => child.href === activeLink?.href,
              );

            const isActive = activeLink?.href === link.href;
            const isExpanded = expandedMenus.has(link.label);
            const hasChildren = link.children && link.children.length > 0;

            // Use a stable key that combines href and label to ensure uniqueness
            const linkKey = `${link.href}-${link.label}`;

            if (hasChildren) {
              const activeChild = link.children.find(
                (child: any) => child.href === activeLink?.href,
              );
              return (
                <div key={linkKey} className="mb-0.5">
                  {actualType === "admin" &&
                    (!collapsed || isMobile) &&
                    link.group !== (siblings[index - 1] as any)?.group && (
                      <p className="px-3 pb-1 pt-4 text-xs font-medium text-[var(--vms-ink-muted)]">
                        {link.group}
                      </p>
                    )}
                  <div
                    className={cn(
                      "flex min-h-11 w-full items-center rounded-[var(--vms-radius-control)] text-sm font-medium transition-colors duration-[var(--vms-motion)] lg:min-h-10",
                      "group relative",
                      isMobile || !collapsed ? "gap-1" : "justify-center",
                      isParentActive
                        ? actualType === "admin"
                          ? "font-semibold text-[var(--vms-ink)]"
                          : "bg-[var(--vms-coral-soft)] font-semibold text-[var(--vms-focus)]"
                        : "text-[var(--vms-ink-muted)] hover:bg-[var(--vms-surface-subtle)] hover:text-[var(--vms-ink)]",
                    )}
                  >
                    {isParentActive ? (
                      <span
                        aria-hidden="true"
                        className="absolute left-0 h-3/5 w-0.5 rounded-full bg-[var(--vms-active-accent)]"
                      />
                    ) : null}
                    <Link
                      href={formatAdminHref(link.href)}
                      onClick={() => {
                        triggerPageGuideForHref(link.href);
                        handleLinkClick();
                      }}
                      aria-current={isActive ? "page" : undefined}
                      title={collapsed && !isMobile ? link.label : undefined}
                      className={cn(
                        "flex min-h-11 min-w-0 items-center gap-3 rounded-[var(--vms-radius-control)] py-2 lg:min-h-10",
                        isMobile || !collapsed ? "flex-1 px-3" : "px-2",
                      )}
                    >
                      <Icon
                        className={cn(
                          "h-[18px] w-[18px] flex-shrink-0",
                          (activeChild || isActive) &&
                            actualType !== "admin" &&
                            "text-[var(--vms-focus)]",
                        )}
                      />
                      {(isMobile || !collapsed) && (
                        <span
                          className={cn(
                            "min-w-0 flex-1 line-clamp-2 break-words text-left leading-5",
                            (activeChild || isActive) && "font-semibold",
                          )}
                        >
                          {link.label}
                        </span>
                      )}
                    </Link>
                    {(isMobile || !collapsed) && (
                      <button
                        type="button"
                        onClick={() => toggleMenu(link.label)}
                        aria-expanded={isExpanded}
                        aria-label={`${isExpanded ? "Collapse" : "Expand"} ${link.label}`}
                        className="grid h-11 w-11 shrink-0 place-items-center rounded-[var(--vms-radius-control)] text-[var(--vms-ink-muted)] transition-colors duration-[var(--vms-motion)] hover:bg-[var(--vms-surface-subtle)] hover:text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)] sm:h-9 sm:w-9"
                      >
                        <motion.div
                          animate={{ rotate: isExpanded ? 180 : 0 }}
                          className="flex-shrink-0"
                        >
                          <ChevronDown className="h-3.5 w-3.5" />
                        </motion.div>
                      </button>
                    )}
                  </div>

                  <AnimatePresence>
                    {isExpanded && (isMobile || !collapsed) && (
                      <motion.ul
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{
                          type: "spring",
                          stiffness: 300,
                          damping: 35,
                          mass: 0.5,
                        }}
                        className="ml-4 mt-1 space-y-0.5 overflow-hidden "
                      >
                        {link.children.map((child: any) => {
                          const ChildIcon = child.icon;
                          const isChildActive = child.href === activeLink?.href;

                          return (
                            <li key={child.href} className="pl-3 py-0.5">
                              <Link
                                href={formatAdminHref(child.href)}
                                onClick={() => {
                                  triggerPageGuideForHref(child.href);
                                  handleLinkClick();
                                }}
                                className={cn(
                                  "flex min-h-11 px-2 items-center text-[13px] font-medium transition-colors duration-[var(--vms-motion)] lg:min-h-10",
                                  "gap-3",
                                  isChildActive
                                    ? actualType === "admin"
                                      ? "border-l-2 border-[var(--vms-active-accent)] font-semibold text-[var(--vms-ink)]"
                                      : "border-l-2 border-[var(--vms-active-accent)] bg-[var(--vms-coral-soft)] font-semibold text-[var(--vms-focus)]"
                                    : "text-[var(--vms-ink-muted)] hover:bg-[var(--vms-surface-subtle)] hover:text-[var(--vms-ink)]",
                                )}
                              >
                                <ChildIcon className="h-[18px] w-[18px] flex-shrink-0" />
                                <span className="min-w-0 flex-1 line-clamp-2 break-words leading-5">
                                  {child.label}
                                </span>
                              </Link>
                            </li>
                          );
                        })}
                      </motion.ul>
                    )}
                  </AnimatePresence>
                </div>
              );
            }

            return (
              <div key={linkKey}>
                {actualType === "admin" &&
                  (!collapsed || isMobile) &&
                  link.group !== (siblings[index - 1] as any)?.group && (
                    <p className="px-3 pb-1 pt-4 text-xs font-medium text-[var(--vms-ink-muted)]">
                      {link.group}
                    </p>
                  )}
                <SidebarLink
                  link={{ ...link, href: formatAdminHref(link.href) }}
                  isActive={isActive}
                  collapsed={collapsed}
                  isMobile={isMobile}
                  isAdmin={actualType === "admin"}
                  onClick={() => {
                    triggerPageGuideForHref(link.href);
                    handleLinkClick();
                  }}
                />
              </div>
            );
  };

  const renderPluginSection = (plugin: PluginNavigationGroup) => {
    const renderRoute = (route: PluginNavigationRoute) => {
      const isActive =
        activePluginNavigation?.pluginName === plugin.name &&
        activePluginNavigation.routeKey === route.key;
      const RouteIcon = pluginRouteIcon(route.icon);
      return (
        <li key={route.key} className="pl-3 py-0.5">
          <Link
            onClick={handleLinkClick}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex min-h-11 items-center rounded-[var(--vms-radius-control)] text-[13px] font-medium transition-colors duration-[var(--vms-motion)] lg:min-h-9",
              "group relative",
              "gap-3 px-3 py-2",
              isActive
                ? actualType === "admin"
                  ? "border-l-2 border-[var(--vms-active-accent)] pl-[10px] font-semibold text-[var(--vms-ink)]"
                  : "border-l-2 border-[var(--vms-active-accent)] bg-[var(--vms-coral-soft)] pl-[10px] font-semibold text-[var(--vms-focus)]"
                : "text-[var(--vms-ink-muted)] hover:bg-[var(--vms-surface-subtle)] hover:text-[var(--vms-ink)]",
            )}
            href={withSite(route.href, activeSiteId)}
          >
            <RouteIcon
              aria-hidden="true"
              className={cn(
                "h-[18px] w-[18px] flex-shrink-0",
                isActive && "text-[var(--vms-focus)]",
              )}
            />
            <span className="min-w-0 flex-1 line-clamp-2 break-words leading-5">
              {route.label}
            </span>
          </Link>
        </li>
      );
    };

    const SectionIcon = pluginSectionIcon(plugin.icon);

    return (
      <div
        key={plugin.name}
        className="mb-0.5"
        data-plugin-navigation={plugin.name}
      >
        {isMobile || !collapsed ? (
          <p className="flex items-center gap-2 px-3 pb-1 pt-4 text-xs font-medium text-[var(--vms-ink-muted)]">
            <SectionIcon
              aria-hidden="true"
              className="h-3.5 w-3.5 flex-shrink-0"
            />
            <span>{plugin.label}</span>
          </p>
        ) : null}
        {plugin.routes.length ? (
          <ul className="ml-4 mt-1 space-y-0.5 border-l border-[var(--vms-line)]">
            {plugin.routes.map(renderRoute)}
          </ul>
        ) : null}
        {plugin.menus.map((menu) => {
          const isExpanded = expandedMenus.has(menu.key);
          const MenuIcon = pluginMenuIcon(menu.icon);
          const hasActiveRoute =
            activePluginNavigation?.pluginName === plugin.name &&
            (activePluginNavigation.menuKey === menu.key ||
              menu.routes.some(
                (route) => route.key === activePluginNavigation.routeKey,
              ));
          return (
            <div key={menu.key} data-plugin-menu={menu.label}>
              <button
                type="button"
                onClick={() => toggleMenu(menu.key)}
                aria-expanded={isExpanded}
                title={collapsed && !isMobile ? menu.label : undefined}
                className={cn(
                  "flex min-h-11 w-full items-center rounded-[var(--vms-radius-control)] text-sm font-medium transition-colors duration-[var(--vms-motion)] lg:min-h-10",
                  "group relative",
                  isMobile || !collapsed
                    ? "gap-3 px-3 py-2.5 justify-between"
                    : "justify-center px-2 py-2.5",
                  hasActiveRoute
                    ? actualType === "admin"
                      ? "font-semibold text-[var(--vms-ink)]"
                      : "bg-[var(--vms-coral-soft)] font-semibold text-[var(--vms-focus)]"
                    : "text-[var(--vms-ink-muted)] hover:bg-[var(--vms-surface-subtle)] hover:text-[var(--vms-ink)]",
                )}
              >
                <div
                  className={cn(
                    "flex items-center gap-3 min-w-0",
                    (isMobile || !collapsed) && "flex-1",
                  )}
                >
                  <MenuIcon
                    aria-hidden="true"
                    className={cn(
                      "h-[18px] w-[18px] flex-shrink-0",
                      hasActiveRoute && "text-[var(--vms-action)]",
                    )}
                  />
                  {(isMobile || !collapsed) && (
                    <span
                      className={cn(
                        "min-w-0 flex-1 line-clamp-2 break-words text-left leading-5",
                        hasActiveRoute && "font-semibold",
                      )}
                    >
                      {menu.label}
                    </span>
                  )}
                </div>
                {(isMobile || !collapsed) && (
                  <motion.div
                    aria-hidden="true"
                    animate={{ rotate: isExpanded ? 180 : 0 }}
                    className="flex-shrink-0"
                  >
                    <ChevronDown className="h-3.5 w-3.5 text-[var(--vms-ink-muted)]" />
                  </motion.div>
                )}
              </button>
              <AnimatePresence>
                {isExpanded && (isMobile || !collapsed) && (
                  <motion.ul
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{
                      type: "spring",
                      stiffness: 300,
                      damping: 35,
                      mass: 0.5,
                    }}
                    className="ml-4 mt-1 space-y-0.5 overflow-hidden border-l border-[var(--vms-line)]"
                  >
                    {menu.routes.map(renderRoute)}
                  </motion.ul>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <aside
      style={{
        width: !isMobile && collapsed ? 72 : 256,
        minWidth: !isMobile && collapsed ? 72 : 256,
      }}
      className={cn(
        "sticky top-0 flex flex-col overflow-hidden border-r border-[var(--vms-line)] bg-[var(--vms-surface)] transition-[width,min-width] duration-[var(--vms-motion)]",
        "h-full flex-shrink-0 z-30",
      )}
    >
      <div className="border-b border-[var(--vms-line)]">
        <WorkspaceSwitcher
          collapsed={collapsed}
          onToggleCollapse={!isMobile ? toggleCollapse : undefined}
          onMobileClose={onMobileClose}
          isMobile={isMobile}
        />
      </div>

      <nav
        className={cn(
          "flex-1 min-h-0 space-y-1.5 overflow-y-auto overflow-x-hidden custom-scrollbar",
          isMobile || !collapsed ? "p-3" : "py-4 px-0",
        )}
      >
        {showNavigationSkeleton ? (
          <NavigationSkeleton collapsed={collapsed} isMobile={isMobile} />
        ) : (
          <>
            {links
              .filter((link: any) => link.group !== "Account")
              .map((link: any, index: number, siblings: any[]) =>
                renderLink(link, index, siblings),
              )}
            {pluginGroups.map((plugin) => renderPluginSection(plugin))}
            {links
              .filter((link: any) => link.group === "Account")
              .map((link: any, index: number, siblings: any[]) =>
                renderLink(link, index, siblings),
              )}
          </>
        )}
      </nav>

      {actualType === "admin" && (isMobile || !collapsed) ? (
        <div className="border-t border-[var(--vms-line)] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {workspaceContext.data?.management?.is_administrator ? (
            <>
              <button
                type="button"
                onClick={() => {
                  const guideSiteId =
                    workspaceContext.data?.site_id ?? activeSiteId;
                  if (!guideSiteId) return;
                  requestOpenWorkspaceGuide(
                    workspaceGuideKey("site", guideSiteId),
                  );
                  handleLinkClick();
                }}
                className="flex min-h-11 w-full items-center gap-2 rounded-[var(--vms-radius-control)] px-2 text-xs font-medium text-[var(--vms-ink-muted)] transition-colors duration-[var(--vms-motion)] hover:bg-[var(--vms-surface-subtle)] hover:text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
              >
                <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
                Workspace guide
              </button>
              {currentPageGuide ? (
                <button
                  type="button"
                  onClick={() => {
                    requestPageGuide(pathname, { auto: false });
                    handleLinkClick();
                  }}
                  className="flex min-h-11 w-full items-center gap-2 rounded-[var(--vms-radius-control)] px-2 text-xs font-medium text-[var(--vms-ink-muted)] transition-colors duration-[var(--vms-motion)] hover:bg-[var(--vms-surface-subtle)] hover:text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                >
                  <MapIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Page guide
                </button>
              ) : null}
            </>
          ) : null}
          <Link
            href="/?lobby=1"
            prefetch={false}
            onClick={handleLinkClick}
            className="flex min-h-11 items-center gap-2 rounded-[var(--vms-radius-control)] px-2 text-xs font-semibold text-[var(--vms-ink)] transition-colors duration-[var(--vms-motion)] hover:bg-[var(--vms-surface-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
          >
            <LayoutGrid className="h-4 w-4 shrink-0" aria-hidden="true" />
            All workspaces
          </Link>
          <Link
            href="/organization"
            onClick={handleLinkClick}
            className="flex min-h-11 items-center gap-2 rounded-[var(--vms-radius-control)] px-2 text-xs font-medium text-[var(--vms-ink-muted)] transition-colors duration-[var(--vms-motion)] hover:bg-[var(--vms-surface-subtle)] hover:text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
          >
            <Building2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            Organization home
          </Link>
        </div>
      ) : null}
    </aside>
  );
});
