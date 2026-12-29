"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { Drawer } from "@/components/ui/Drawer";
import { Button } from "@/components/ui/Button";
import { SlideOver } from "@/components/ui/SlideOver";
import { Skeleton } from "@/components/ui/Skeleton";
import { AiAssistant } from "@/features/ai-assistant/AiAssistant";
import { useAppStore } from "@/store/app-store";
import { useAuthStore } from "@/store/auth-store";
import { qualifiedPlaceName } from "@/features/workspaces/catalog";
import { parseApiError } from "@/lib/error-utils";
import { cn } from "@/lib/utils";
import { placeWorkspaceApi, type PlaceContext } from "./api";
import { PlaceSidebar } from "./PlaceSidebar";
const Context = createContext<PlaceContext | null>(null);
export function usePlaceWorkspace() {
  const context = useContext(Context);
  if (!context) throw new Error("Place workspace context is required");
  return context;
}
export function PlaceWorkspaceShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const { placeId } = useParams<{ placeId: string }>();
  const pathname = usePathname();
  const isHome = pathname?.replace(/\/+$/, "") === `/workspace/${placeId}`;
  const user = useAuthStore((state) => state.user);
  const organization = useAppStore((state) => state.organization);
  const setSelectedSite = useAppStore((state) => state.setSelectedSite);
  const [open, setOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const query = useQuery({
    queryKey: ["place-workspace", organization?.id, user?.id, placeId],
    queryFn: () => placeWorkspaceApi.context(placeId),
    retry: false,
    staleTime: 0,
  });
  const context = query.data;
  const assistantAvailability = context?.assistant;
  const assistantEnabled =
    process.env.NEXT_PUBLIC_AI_ASSISTANT_ENABLED === "true" &&
    (assistantAvailability?.available === true ||
      assistantAvailability?.module_enabled === true);

  useEffect(() => {
    if (!assistantEnabled) setAssistantOpen(false);
  }, [assistantEnabled]);

  // The Place context names its owning Site. Adopting it keeps ``X-Site`` a
  // real Site id on every Site-scoped request made inside this workspace, and
  // replaces any stale id a previous session left in storage. Adopt it when
  // the Place resolves, without undoing a switch while navigation is pending.
  const owningSiteId = context?.site_id ?? null;
  const owningSiteName =
    context?.place.site_name?.trim() || context?.place.name || "Site";
  useEffect(() => {
    if (!owningSiteId) return;
    setSelectedSite({ id: owningSiteId, name: owningSiteName });
  }, [owningSiteId, owningSiteName, setSelectedSite]);
  const sidebar = (
    <PlaceSidebar
      placeId={placeId}
      placeName={context ? qualifiedPlaceName(context.place) : undefined}
      context={context}
      onNavigate={() => setOpen(false)}
    />
  );
  return (
    <div className="min-h-screen bg-[var(--vms-canvas)] text-[var(--vms-ink)]">
      <Header
        type="select"
        onMenuClick={() => setOpen(true)}
        sidebarOpen={open}
        onAssistantToggle={() => {
          setAssistantOpen((current) => {
            if (!current) setOpen(false);
            return !current;
          });
        }}
        assistantOpen={assistantOpen}
        assistantEnabled={assistantEnabled}
        logoHref="/?lobby=1"
      />
      <div
        className={cn(
          "lg:grid",
          isHome
            ? "lg:grid-cols-[212px_minmax(0,1fr)]"
            : "lg:grid-cols-[248px_minmax(0,1fr)]",
        )}
      >
        <aside className="sticky top-14 hidden h-[calc(100dvh-56px)] overflow-y-auto border-r border-[var(--vms-line)] bg-[var(--vms-surface)] lg:block">
          {!open && sidebar}
        </aside>
        <main
          id="place-workspace-content"
          className={cn(
            "min-w-0 px-4 py-5 sm:px-6 lg:py-7",
            isHome ? "lg:px-9" : "lg:px-8",
          )}
        >
          <div
            className={cn("mx-auto", isHome ? "max-w-[1260px]" : "max-w-6xl")}
          >
            {query.isPending ? (
              <PlaceContentSkeleton />
            ) : query.isError ? (
              <section
                role="alert"
                className="max-w-xl space-y-4 rounded-xl border border-[var(--vms-danger)] bg-[var(--vms-danger-subtle)] p-5 text-sm"
              >
                <h1 className="text-lg font-semibold">
                  Workspace access unavailable
                </h1>
                <p>{parseApiError(query.error).message}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <Button onClick={() => query.refetch()}>Retry</Button>
                  <Button asChild variant="outline">
                    <Link href="/?lobby=1" prefetch={false}>
                      All workspaces
                    </Link>
                  </Button>
                </div>
              </section>
            ) : context ? (
              <Context.Provider value={context}>{children}</Context.Provider>
            ) : null}
          </div>
        </main>
      </div>
      <Drawer
        isOpen={open}
        onClose={() => setOpen(false)}
        title={
          context?.effective_use_case === "hospitality"
            ? "Your stay"
            : "Place workspace"
        }
        side="left"
        className="max-w-[17rem]"
        contentClassName="p-0 overflow-y-auto"
      >
        {sidebar}
      </Drawer>
      {assistantEnabled ? (
        <SlideOver
          isOpen={assistantOpen}
          onClose={() => setAssistantOpen(false)}
          title="Enfold assistant"
          description="Ask about Enfold workflows or records available in your current Place and permissions."
          ariaLabel="Enfold assistant"
          size="md"
          bodyClassName="px-4 py-3 sm:px-5 sm:py-4"
        >
          <AiAssistant
            key={`${user?.id ?? ""}:${organization?.id ?? ""}:${placeId}`}
            layout="panel"
            placeId={placeId}
            availability={assistantAvailability}
            hideHeader
          />
        </SlideOver>
      ) : null}
    </div>
  );
}

/**
 * Content-area skeleton. The shell stays mounted so the sidebar, header and
 * workspace switcher never unmount or resize while Place context resolves.
 */
export function PlaceContentSkeleton() {
  return (
    <div className="space-y-5" role="status" aria-busy="true">
      <span className="sr-only">Loading Place workspace</span>
      <div className="space-y-2">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <Skeleton className="h-36 w-full rounded-xl" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-44 w-full rounded-xl" />
        <Skeleton className="h-44 w-full rounded-xl" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-52 w-full rounded-xl" />
        <Skeleton className="h-52 w-full rounded-xl" />
      </div>
    </div>
  );
}
