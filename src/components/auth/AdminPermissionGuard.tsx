"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useAdminProfile } from "@/hooks/use-admin-profile";
import { contextualAdminLinks, isModuleEnabled } from "@/config/admin-routes";
import { useWorkspaceContext } from "@/features/context/use-workspace-context";
import { workspacePermissions } from "@/features/context/api";
import { hasAdminPermission } from "@/lib/permissions";
import { ShieldAlert, Home, ArrowLeft } from "lucide-react";
import { Button } from "../ui/Button";
import { RequestErrorState } from "../ui/RequestErrorState";
import Link from "next/link";
import { PageSkeleton } from "../ui/Skeleton";
import { useEffect, useMemo, useState } from "react";
import { useAppStore } from "@/store/app-store";
import { getApiErrorStatus } from "@/lib/error-utils";
import { withSite } from "@/lib/site-context";

interface AdminPermissionGuardProps {
  children: React.ReactNode;
}

export function AdminPermissionGuard({ children }: AdminPermissionGuardProps) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const selectedSite = useAppStore((state) => state.selectedSite);
  const workspace = useWorkspaceContext();
  const { data: adminProfile, isLoading } = useAdminProfile();
  const [redirecting, setRedirecting] = useState(false);

  const activeRole = useMemo(() => adminProfile, [adminProfile]);

  const matchedRoute = useMemo(() => {
    const links = contextualAdminLinks(
      workspace.data?.modules,
      workspace.data?.module_groups,
      workspace.data?.effective_use_case ?? undefined,
    );
    const flattened: any[] = [];
    links.forEach((link) => {
      flattened.push(link);
      if (link.children) {
        flattened.push(...link.children);
      }
    });

    // Find the link that matches the current pathname
    // Sort by length descending to match most specific route first
    const sorted = [...flattened].sort(
      (a, b) => (b.href?.length || 0) - (a.href?.length || 0),
    );
    return sorted.find(
      (link) =>
        link.href !== "#" &&
        (pathname === link.href ||
          (link.href !== "/admin" && pathname?.startsWith(link.href + "/"))),
    );
  }, [
    pathname,
    workspace.data?.effective_use_case,
    workspace.data?.module_groups,
    workspace.data?.modules,
  ]);
  const requiredPermission = matchedRoute?.permission;
  const workspaceHasPermission = useMemo(() => {
    if (!requiredPermission) return true;
    const required = Array.isArray(requiredPermission)
      ? requiredPermission
      : [requiredPermission];
    const grants = workspacePermissions(workspace.data);
    return required.some((permission) =>
      grants.some((grant) => {
        if (grant === "*") return true;
        if (grant.endsWith(".*")) {
          return permission.startsWith(grant.slice(0, -1));
        }
        return grant === permission;
      }),
    );
  }, [requiredPermission, workspace.data]);

  const normalizedPathname = pathname?.replace(/\/+$/, "") || "";
  const requiresManagementContext = normalizedPathname.startsWith("/admin");
  const search = searchParams?.toString() ?? "";

  // Keep Site scope in each admin URL. Persisting context in sessionStorage
  // makes the fallback tab-local; the URL remains authoritative for reloads,
  // copied links and browser history.
  useEffect(() => {
    if (!requiresManagementContext || !pathname) return;
    const params = new URLSearchParams(search);
    const legacySiteId = params.get("site");
    if (!params.has("site_id") && legacySiteId) {
      params.set("site_id", legacySiteId);
    }
    params.delete("site");
    if (!params.has("site_id") && selectedSite?.id) {
      params.set("site_id", selectedSite.id);
    }
    const nextSearch = params.toString();
    if (nextSearch === search) return;
    const hash = typeof window === "undefined" ? "" : window.location.hash;
    router.replace(`${pathname}${nextSearch ? `?${nextSearch}` : ""}${hash}`);
  }, [pathname, requiresManagementContext, router, search, selectedSite?.id]);

  const hasAccess = useMemo(() => {
    if (!requiredPermission) return true;
    if (workspaceHasPermission) return true;
    if (requiresManagementContext) return false;
    if (!activeRole) return false;
    return hasAdminPermission(activeRole, requiredPermission);
  }, [
    activeRole,
    requiredPermission,
    requiresManagementContext,
    workspaceHasPermission,
  ]);
  const managementAccess =
    workspace.data?.management?.is_administrator === true;

  useEffect(() => {
    if (
      isLoading ||
      !requiresManagementContext ||
      workspace.isPending ||
      workspace.isError ||
      managementAccess
    ) {
      return;
    }
    setRedirecting(true);
    router.replace("/organization?reason=management-required");
  }, [
    isLoading,
    managementAccess,
    requiresManagementContext,
    router,
    workspace.isError,
    workspace.isPending,
  ]);

  const invalidSiteContext =
    workspace.isError &&
    [403, 404].includes(getApiErrorStatus(workspace.error) ?? 0);
  useEffect(() => {
    if (!invalidSiteContext || normalizedPathname === "/admin") return;
    setRedirecting(true);
    router.replace(withSite("/admin", selectedSite?.id));
  }, [invalidSiteContext, normalizedPathname, router, selectedSite?.id]);

  useEffect(() => {
    if (
      !requiresManagementContext ||
      normalizedPathname === "/admin" ||
      searchParams?.has("site_id") ||
      searchParams?.has("site") ||
      selectedSite?.id
    ) {
      return;
    }
    router.replace("/admin");
  }, [
    normalizedPathname,
    requiresManagementContext,
    router,
    searchParams,
    selectedSite?.id,
  ]);

  if (isLoading || (requiresManagementContext && workspace.isPending)) {
    return <PageSkeleton label="Loading administration context" />;
  }

  const moduleRoute = matchedRoute;
  const workspaceDenied =
    workspace.isError &&
    [401, 403, 404].includes(getApiErrorStatus(workspace.error) ?? 0);
  if (
    requiresManagementContext &&
    workspace.isError &&
    (workspaceDenied ||
      !workspace.data ||
      !hasAccess ||
      !managementAccess)
  ) {
    return (
      <RequestErrorState
        variant="blocking"
        tone="warning"
        title="Workspace access could not be verified"
        description="We couldn’t confirm your access to this property. Check your connection and try again, or switch to a workspace you can access."
        onRetry={() => void workspace.refetch()}
        isRetrying={workspace.isFetching}
        secondaryAction={
          <Button variant="outline" asChild>
            <Link href="/organization/workspaces">Switch workspace</Link>
          </Button>
        }
      />
    );
  }
  if (requiresManagementContext && (!managementAccess || redirecting)) {
    return (
      <p role="status" className="sr-only">
        Opening the organization dashboard. Management requires authority for
        the selected property.
      </p>
    );
  }
  if (
    !hasAccess ||
    (moduleRoute?.module &&
      !isModuleEnabled(moduleRoute.module, workspace.data?.modules))
  ) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center text-center px-4">
        <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
          <ShieldAlert className="h-10 w-10" />
        </div>
        <h1 className="mb-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Access Denied
        </h1>
        <p className="mb-8 max-w-md text-muted-foreground">
          You don't have the required permissions to view this page. If you
          believe this is an error, please contact your system administrator.
        </p>
        <div className="flex flex-col sm:flex-row gap-3">
          <Button variant="outline" asChild>
            <Link href="/?lobby=1" prefetch={false}>
              <Home className="mr-2 h-4 w-4" />
              Back to Workspaces
            </Link>
          </Button>
          <Button onClick={() => window.history.back()}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Go Back
          </Button>
        </div>
      </div>
    );
  }

  return (
    <>
      {workspace.isError && workspace.data ? (
        <div className="px-4 pt-3 sm:px-6">
          <RequestErrorState
            title="Workspace access check could not be refreshed"
            description="Showing this page using the last successful Site access check."
            tone="warning"
            onRetry={() => void workspace.refetch()}
            isRetrying={workspace.isFetching}
            retryLabel="Retry check"
          />
        </div>
      ) : null}
      {children}
    </>
  );
}
