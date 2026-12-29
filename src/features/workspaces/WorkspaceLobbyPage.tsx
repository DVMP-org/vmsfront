"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BriefcaseBusiness,
  Building2,
  Home,
  Layers3,
  RefreshCw,
} from "lucide-react";
import { useAuth, useVerifyToken } from "@/hooks/use-auth";
import { useRequireEmailVerification } from "@/hooks/use-email-verification-guard";
import {
  useCurrentOrganization,
  useMyOrganizations,
} from "@/hooks/use-organization";
import { useAppStore } from "@/store/app-store";
import { getFullName } from "@/lib/utils";
import { parseApiError } from "@/lib/error-utils";
import { replaceBrowserLocation } from "@/lib/browser-navigation";
import { WorkspaceLobbyHeader } from "@/components/layout/WorkspaceLobbyHeader";
import { AppBarSkeleton, Skeleton } from "@/components/ui/Skeleton";
import { LobbyWorkspaceCard } from "./LobbyWorkspaceCard";
import {
  buildLobbyWorkspaces,
  resolveLobbyWorkspaces,
  type LobbyWorkspace,
} from "./lobby";

export function WorkspaceLobbyLoading() {
  return (
    <div
      className="relative flex min-h-screen flex-col overflow-hidden bg-[var(--vms-canvas)] text-[var(--vms-ink)]"
      style={{
        backgroundImage:
          "radial-gradient(55rem 35rem at 105% 4%, color-mix(in srgb, var(--vms-coral-accent) 7%, transparent), transparent 72%), radial-gradient(43rem 30rem at -10% 100%, color-mix(in srgb, var(--vms-coral-accent) 5%, transparent), transparent 74%)",
      }}
    >
      <AppBarSkeleton />
      <main className="relative mx-auto w-full max-w-[1220px] flex-1 px-4 pb-12 pt-8 sm:px-8 sm:pt-9">
        <div
          role="status"
          aria-busy="true"
          aria-label="Loading workspaces"
          className="mx-auto w-full max-w-[980px]"
        >
          <Skeleton className="mx-auto mb-4 h-1.5 w-10 rounded-full" />
          <Skeleton className="mx-auto h-10 w-52 max-w-full" />

          <div className="mt-7 space-y-6">
            {[0, 1].map((group) => (
              <section key={group} aria-hidden="true">
                <div className="mb-3 flex items-center gap-3">
                  <Skeleton className="size-10 shrink-0" />
                  <Skeleton className="h-5 w-44 max-w-[45%]" />
                  <Skeleton className="ml-auto hidden h-6 w-24 rounded-full sm:block" />
                </div>
                <div className="space-y-1.5">
                  {[0, 1].map((card) => (
                    <div
                      key={card}
                      className={`flex min-h-[72px] items-center gap-3 rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] px-4 sm:gap-4 sm:px-5 ${group === 0 && card === 0 ? "min-h-[92px]" : ""}`}
                    >
                      <Skeleton
                        className={`shrink-0 ${group === 0 && card === 0 ? "size-14" : "size-12"}`}
                      />
                      <div className="min-w-0 flex-1 border-l border-[var(--vms-line-strong)] pl-3 sm:pl-4">
                        <Skeleton className="h-2.5 w-28 max-w-[45%]" />
                        <Skeleton className="mt-2 h-4 w-56 max-w-[85%]" />
                      </div>
                      <Skeleton className="size-9 shrink-0" />
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>

          <div className="mt-12 flex flex-col gap-3 border-t border-[var(--vms-line)] pt-6 sm:flex-row sm:items-center sm:justify-between">
            <Skeleton className="h-4 w-52 max-w-full" />
            <Skeleton className="h-4 w-16" />
          </div>
        </div>
      </main>
    </div>
  );
}

function LobbyPanel({
  title,
  detail,
  action,
}: {
  title: string;
  detail: string;
  action?: React.ReactNode;
}) {
  return (
    <section className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-8 text-center sm:p-10">
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-[var(--vms-radius-surface)] bg-[var(--vms-surface-subtle)] text-[var(--vms-ink-muted)]">
        <Building2 className="h-7 w-7" />
      </span>
      <h2 className="mt-4 text-lg font-semibold tracking-[-0.02em]">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[var(--vms-ink-muted)]">
        {detail}
      </p>
      {action ? <div className="mt-5">{action}</div> : null}
    </section>
  );
}

export function WorkspaceLobbyPage() {
  const router = useRouter();
  const { logout } = useAuth();
  const context = useVerifyToken();
  const { organization } = useCurrentOrganization();
  const { data: organizations = [] } = useMyOrganizations();
  const setSelectedSite = useAppStore((state) => state.setSelectedSite);
  useRequireEmailVerification(true);

  const [allowPicker, setAllowPicker] = useState(false);
  const redirectedTo = useRef<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setAllowPicker(params.get("lobby") === "1");
  }, []);

  const workspaces = useMemo(
    () =>
      context.data
        ? buildLobbyWorkspaces({ context: context.data, organization })
        : [],
    [context.data, organization],
  );
  const resolution = useMemo(
    () => resolveLobbyWorkspaces(workspaces),
    [workspaces],
  );
  const workspaceGroups = [
    {
      id: "organization-workspaces",
      title: "Organization",
      icon: Layers3,
      items: workspaces.filter(
        (workspace) => workspace.type === "organization",
      ),
    },
    {
      id: "site-workspaces",
      title: "Sites you manage",
      icon: Building2,
      items: workspaces.filter((workspace) => workspace.type === "site_admin"),
    },
    {
      id: "site-employee-workspaces",
      title: "Site staff",
      icon: BriefcaseBusiness,
      items: workspaces.filter(
        (workspace) => workspace.type === "site_employee",
      ),
    },
    {
      id: "place-workspaces",
      title: "My workspaces",
      icon: Home,
      items: workspaces.filter((workspace) => workspace.type === "party"),
    },
  ].filter((group) => group.items.length > 0);

  const openWorkspace = useCallback(
    (workspace: LobbyWorkspace) => {
      if (workspace.selection) {
        setSelectedSite(workspace.selection);
      }
      router.push(workspace.destination);
    },
    [router, setSelectedSite],
  );

  useEffect(() => {
    if (!context.isSuccess) return;
    // Read the URL directly: the redirect decision must not depend on a state
    // update that a later effect has not committed yet.
    const pickerRequested =
      new URLSearchParams(window.location.search).get("lobby") === "1";
    if (pickerRequested) return;
    if (resolution.kind !== "redirect") return;
    if (redirectedTo.current === resolution.workspace.id) return;
    redirectedTo.current = resolution.workspace.id;
    if (resolution.workspace.selection) {
      setSelectedSite(resolution.workspace.selection);
    }
    // The lobby is served through a root rewrite; a document navigation is
    // reliable here where an early App Router push can leave the transition
    // pending after hydration.
    replaceBrowserLocation(resolution.workspace.destination);
  }, [context.isSuccess, resolution, setSelectedSite]);

  const redirecting =
    context.isSuccess && resolution.kind === "redirect" && !allowPicker;
  const canSwitchOrganization = organizations.length > 1;
  const credential = context.data?.user;
  const signedInName =
    getFullName(
      credential?.first_name,
      credential?.last_name,
      credential?.email || "",
    ) ||
    context.data?.party?.display_name ||
    "your account";
  const organizationName = organization?.name || "your organization";

  if (context.isPending || redirecting) {
    return <WorkspaceLobbyLoading />;
  }

  return (
    <div
      className="relative flex min-h-screen flex-col overflow-hidden bg-[var(--vms-canvas)] text-[var(--vms-ink)]"
      style={{
        backgroundImage:
          "radial-gradient(55rem 35rem at 105% 4%, color-mix(in srgb, var(--vms-coral-accent) 7%, transparent), transparent 72%), radial-gradient(43rem 30rem at -10% 100%, color-mix(in srgb, var(--vms-coral-accent) 5%, transparent), transparent 74%)",
      }}
    >
      <WorkspaceLobbyHeader canSwitchOrganization={canSwitchOrganization} />

      <main className="relative mx-auto w-full max-w-[1220px] flex-1 px-4 pb-12 pt-8 sm:px-8 sm:pt-9">
        {context.isError && !context.isPending ? (
          <LobbyPanel
            title="Your workspaces could not be loaded"
            detail={parseApiError(context.error).message}
            action={
              <button
                type="button"
                onClick={() => context.refetch()}
                className="inline-flex min-h-11 items-center gap-2 rounded-[var(--vms-radius-control)] bg-[var(--vms-action)] px-4 text-sm font-semibold text-[var(--vms-on-action)] transition-colors hover:bg-[var(--vms-action-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)] focus-visible:ring-offset-2"
              >
                <RefreshCw className="h-4 w-4" />
                Try again
              </button>
            }
          />
        ) : null}

        {context.isSuccess && !redirecting ? (
          <div className="mx-auto w-full max-w-[980px]">
            <header className="text-center">
              <span
                aria-hidden="true"
                className="mx-auto mb-4 block h-1.5 w-10 rounded-full bg-[var(--vms-coral-accent)]"
              />
              <h1 className="text-[32px] font-semibold tracking-[-0.045em] sm:text-[40px] sm:leading-[1.1]">
                Workspaces
              </h1>
            </header>

            <section aria-labelledby="available-workspaces" className="mt-7">
              <h2 id="available-workspaces" className="sr-only">
                Available workspaces
              </h2>

              {resolution.kind === "empty" ? (
                <div className="mt-4">
                  <LobbyPanel
                    title="No workspace access yet"
                    detail={`Your account has no active organization, site or place role in ${organizationName}. Ask an organization administrator to grant access.`}
                    action={
                      canSwitchOrganization ? (
                        <Link
                          href="/organizations"
                          prefetch={false}
                          className="inline-flex min-h-11 items-center justify-center rounded-[var(--vms-radius-control)] bg-[var(--vms-action)] px-4 text-sm font-semibold text-[var(--vms-on-action)] transition-colors hover:bg-[var(--vms-action-hover)]"
                        >
                          Change organization
                        </Link>
                      ) : null
                    }
                  />
                </div>
              ) : (
                <div className="space-y-6">
                  {workspaceGroups.map((group) => {
                    const Icon = group.icon;
                    return (
                      <section key={group.id} aria-labelledby={group.id}>
                        <div className="mb-3 flex items-center gap-3">
                          <span
                            aria-hidden="true"
                            className="grid size-10 shrink-0 place-items-center rounded-[var(--vms-radius-control)] bg-[color-mix(in_srgb,var(--vms-coral-accent)_10%,white)] text-[var(--vms-coral-accent)]"
                          >
                            <Icon className="size-5" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <h3
                              id={group.id}
                              className="text-lg font-semibold tracking-[-0.03em] leading-5"
                            >
                              {group.title}
                            </h3>
                          </div>
                          <span className="hidden shrink-0 rounded-full bg-[var(--vms-surface-subtle)] px-3 py-1 text-xs text-[var(--vms-ink-muted)] sm:inline-flex">
                            {group.items.length}{" "}
                            {group.items.length === 1
                              ? "workspace"
                              : "workspaces"}
                          </span>
                        </div>
                        <ul className="space-y-1.5">
                          {group.items.map((workspace) => (
                            <li key={workspace.id}>
                              <LobbyWorkspaceCard
                                workspace={workspace}
                                emphasized={workspace.type === "organization"}
                                onOpen={openWorkspace}
                              />
                            </li>
                          ))}
                        </ul>
                      </section>
                    );
                  })}
                </div>
              )}
            </section>

            <footer className="mt-12 flex flex-col gap-3 border-t border-[var(--vms-line)] pt-6 text-sm text-[var(--vms-ink-muted)] sm:flex-row sm:items-center sm:justify-between">
              <p>
                Signed in as{" "}
                <span className="font-medium text-[var(--vms-ink)]">
                  {signedInName}
                </span>
              </p>
              <button
                type="button"
                onClick={() => logout()}
                className="inline-flex min-h-11 items-center font-semibold text-[var(--vms-ink)] transition-colors hover:text-[var(--vms-danger)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)] focus-visible:ring-offset-2"
              >
                Sign out
              </button>
            </footer>
          </div>
        ) : null}
      </main>
    </div>
  );
}
