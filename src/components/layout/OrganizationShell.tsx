"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  Compass,
  Home,
  BookOpen,
  LayoutGrid,
  Menu,
  Plug,
  Puzzle,
  Settings,
  ShieldCheck,
  UserCog,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Header } from "./Header";
import { RouteAnnouncer } from "./RouteAnnouncer";
import { Button } from "@/components/ui/Button";
import { SlideOver } from "@/components/ui/SlideOver";
import { cn } from "@/lib/utils";
import { useMediaQuery } from "@/hooks/use-media-query";
import { useAdminProfile } from "@/hooks/use-admin-profile";
import { hasAdminPermission } from "@/lib/permissions";
import { workspaceGuideKey } from "@/features/workspace-guide/state";
import { useWorkspaceGuideUi } from "@/features/workspace-guide/store";
import { useAppStore } from "@/store/app-store";

// Keep anchor attributes stable when the surrounding host editor annotates
// navigation before React hydrates, as it does for the shared header link.
const navigationAnchorProps = {
  contentEditable: false,
  style: { cursor: "pointer" },
} as const;

interface OrganizationNavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Any one of these organization-level grants reveals the link. */
  permissions?: string[];
  exact?: boolean;
  activePaths?: string[];
}

const navigationGroups: { label: string; items: OrganizationNavItem[] }[] = [
  {
    label: "Overview",
    items: [{ href: "/organization", label: "Home", icon: Home, exact: true }],
  },
  {
    label: "Portfolio",
    items: [
      {
        href: "/organization/sites",
        label: "Sites",
        icon: Building2,
        permissions: ["places.list"],
      },
      {
        href: "/organization/policies",
        label: "Policies & standards",
        icon: ShieldCheck,
        permissions: ["settings.show", "organizations.show"],
      },
      {
        href: "/organization/administrators",
        label: "Members & Roles",
        icon: Users,
        permissions: ["admins.list"],
      },
      {
        href: "/organization/managers",
        label: "Site managers",
        icon: UserCog,
        permissions: ["admins.list"],
      },
      {
        href: "/organization/integrations",
        label: "Integrations",
        icon: Plug,
        permissions: ["admins.list", "organizations.show"],
      },
      {
        href: "/organization/plugins",
        label: "Plugins",
        icon: Puzzle,
        permissions: ["admins.list"],
      },
      {
        href: "/organization/knowledge",
        label: "Knowledge documents",
        icon: BookOpen,
        permissions: ["organizations.show"],
      },
      {
        href: "/organization/settings",
        label: "Settings",
        icon: Settings,
        permissions: ["organizations.show"],
      },
    ],
  },
];

function isActiveLink(
  item: OrganizationNavItem,
  pathname: string | null | undefined,
) {
  if (!pathname) return false;
  const currentPath = pathname.replace(/\/+$/, "") || "/";
  if (item.exact) return currentPath === item.href;
  return [item.href, ...(item.activePaths ?? [])].some(
    (path) => currentPath === path || currentPath.startsWith(`${path}/`),
  );
}

function OrganizationNavigation({
  groups,
  pathname,
  onNavigate,
  onOpenGuide,
}: {
  groups: typeof navigationGroups;
  pathname: string | null;
  onNavigate?: () => void;
  onOpenGuide?: () => void;
}) {
  return (
    <>
      <nav aria-label="Organization navigation" className="space-y-5 p-3">
        {groups.map((group) => (
          <div key={group.label}>
            <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--vms-ink-muted)]">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isActiveLink(item, pathname);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    {...navigationAnchorProps}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "relative flex min-h-11 items-center gap-3 rounded-[var(--vms-radius-control)] px-3 text-sm transition-colors duration-[var(--vms-motion)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]",
                      active
                        ? "font-semibold text-[var(--vms-ink)] before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-[var(--vms-active-accent)]"
                        : "font-medium text-[var(--vms-ink-muted)] hover:text-[var(--vms-ink)]",
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
      <div className="mx-3 mt-4 border-t border-[var(--vms-line)] pt-3">
        {onOpenGuide ? (
          <button
            type="button"
            onClick={() => {
              onOpenGuide();
              onNavigate?.();
            }}
            className="flex min-h-11 w-full items-center gap-3 rounded-[var(--vms-radius-control)] px-3 text-sm font-medium text-[var(--vms-ink-muted)] transition-colors duration-[var(--vms-motion)] hover:bg-[var(--vms-surface-subtle)] hover:text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
          >
            <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
            Workspace guide
          </button>
        ) : null}
        <Link
          href="/?lobby=1"
          prefetch={false}
          {...navigationAnchorProps}
          onClick={onNavigate}
          className="flex min-h-11 items-center gap-3 rounded-[var(--vms-radius-control)] px-3 text-sm font-semibold text-[var(--vms-ink)] transition-colors duration-[var(--vms-motion)] hover:bg-[var(--vms-surface-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
        >
          <LayoutGrid className="h-4 w-4" aria-hidden="true" />
          All workspaces
        </Link>
        <Link
          href="/organizations"
          prefetch={false}
          {...navigationAnchorProps}
          onClick={onNavigate}
          className="flex min-h-11 items-center gap-3 rounded-[var(--vms-radius-control)] px-3 text-sm font-medium text-[var(--vms-ink-muted)] transition-colors duration-[var(--vms-motion)] hover:bg-[var(--vms-surface-subtle)] hover:text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
        >
          <Building2 className="h-4 w-4" aria-hidden="true" />
          All organizations
        </Link>
      </div>
    </>
  );
}

export function OrganizationShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const organization = useAppStore((state) => state.organization);
  const profile = useAdminProfile();
  const requestOpenWorkspaceGuide = useWorkspaceGuideUi(
    (state) => state.requestOpen,
  );
  const guideKey = organization?.slug
    ? workspaceGuideKey("organization", organization.slug)
    : null;
  const openGuide =
    guideKey &&
    hasAdminPermission(profile.data, ["organizations.show", "admins.list"])
      ? () => requestOpenWorkspaceGuide(guideKey)
      : undefined;
  const visibleGroups = navigationGroups
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) =>
          !item.permissions ||
          hasAdminPermission(profile.data, item.permissions),
      ),
    }))
    .filter((group) => group.items.length > 0);
  const activeItem = visibleGroups
    .flatMap((group) => group.items)
    .find((item) => isActiveLink(item, pathname));

  useEffect(() => setMobileNavOpen(false), [pathname]);
  useEffect(() => {
    if (isDesktop) setMobileNavOpen(false);
  }, [isDesktop]);

  return (
    <div className="min-h-screen bg-[var(--vms-canvas)] text-[var(--vms-ink)]">
      <Header type="select" logoHref="/?lobby=1" />
      <RouteAnnouncer />
      <div className="flex min-h-[calc(100vh-3.5rem)]">
        <aside className="hidden w-64 shrink-0 border-r border-[var(--vms-line)] bg-[var(--vms-surface)] lg:block">
          <div className="border-b border-[var(--vms-line)] px-4 py-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--vms-ink-muted)]">
              Organization
            </p>
            <p
              className="mt-1 line-clamp-2 break-words text-sm font-semibold"
              title={organization?.name || "Current organization"}
            >
              {organization?.name || "Current organization"}
            </p>
          </div>
          <OrganizationNavigation
            groups={visibleGroups}
            pathname={pathname}
            onOpenGuide={openGuide}
          />
        </aside>

        <main className="min-w-0 flex-1">
          <div className="mx-auto w-full max-w-[1280px] px-4 py-5 sm:px-6 sm:py-8 lg:px-8">
            <div className="mb-5 flex items-center gap-3 border-b border-[var(--vms-line)] pb-3 lg:hidden">
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                onClick={() => setMobileNavOpen(true)}
                aria-expanded={mobileNavOpen && !isDesktop}
                aria-label="Open organization navigation"
              >
                <Menu className="h-4 w-4" aria-hidden="true" />
                Menu
              </Button>
              <span className="min-w-0 truncate text-sm font-semibold text-[var(--vms-ink)]">
                {activeItem?.label ?? "Organization"}
              </span>
            </div>
            {children}
          </div>
        </main>
      </div>
      <SlideOver
        isOpen={mobileNavOpen && !isDesktop}
        onClose={() => setMobileNavOpen(false)}
        side="left"
        size="sm"
        title="Organization navigation"
        description={organization?.name || "Current organization"}
        initialFocusSelector='nav a[aria-current="page"]'
      >
        <OrganizationNavigation
          groups={visibleGroups}
          pathname={pathname}
          onNavigate={() => setMobileNavOpen(false)}
          onOpenGuide={openGuide}
        />
      </SlideOver>
    </div>
  );
}
