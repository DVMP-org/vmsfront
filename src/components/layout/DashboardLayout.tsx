"use client";

import { Suspense, useState, useEffect, useCallback, useRef } from "react";
import dynamic from "next/dynamic";
import { Header } from "./Header";
import { RouteAnnouncer } from "./RouteAnnouncer";
import { AiAssistant } from "@/features/ai-assistant/AiAssistant";
import { useAssistantAvailability } from "@/features/ai-assistant/queries";
import { SlideOver } from "@/components/ui/SlideOver";
import { useAppStore } from "@/store/app-store";
import { useAuthStore } from "@/store/auth-store";

import { cn } from "@/lib/utils";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { useRequireEmailVerification } from "@/hooks/use-email-verification-guard";
import {
  AppBarSkeleton,
  PageSkeleton,
  Skeleton,
} from "@/components/ui/Skeleton";

function SidebarLoadingSkeleton() {
  return (
    <aside
      aria-hidden="true"
      className="flex h-full w-64 shrink-0 flex-col border-r border-[var(--vms-line)] bg-[var(--vms-surface)]"
    >
      <div className="border-b border-[var(--vms-line)] p-3">
        <Skeleton className="h-11 w-full rounded-md" />
      </div>
      <div className="flex-1 space-y-5 overflow-hidden p-3">
        {[0, 1, 2].map((group) => (
          <div key={group} className="space-y-1.5">
            <Skeleton className="mb-2 ml-3 h-2.5 w-20" />
            {[0, 1, 2].map((row) => (
              <div
                key={row}
                className="flex h-10 items-center gap-3 rounded-[var(--vms-radius-control)] px-3"
              >
                <Skeleton className="h-4 w-4 shrink-0" />
                <Skeleton className={`h-3 ${row % 2 ? "w-36" : "w-28"}`} />
              </div>
            ))}
          </div>
        ))}
      </div>
    </aside>
  );
}

const Sidebar = dynamic(() => import("./Sidebar").then((mod) => mod.Sidebar), {
  ssr: false,
  loading: () => <SidebarLoadingSkeleton />,
});

interface DashboardLayoutProps {
  children: React.ReactNode;
  type: "resident" | "admin";
}

export function DashboardLayout({ children, type }: DashboardLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const organization = useAppStore((state) => state.organization);
  const selectedSite = useAppStore((state) => state.selectedSite);
  const userId = useAuthStore((state) => state.user?.id);
  const assistantScopeKey = [
    userId ?? "",
    organization?.id ?? "",
    selectedSite?.id ?? "",
  ].join(":");
  const assistantFeatureEnabled =
    type === "admin" &&
    process.env.NEXT_PUBLIC_AI_ASSISTANT_ENABLED === "true";
  const assistantAvailability = useAssistantAvailability(
    assistantFeatureEnabled,
  );
  const assistantEnabled =
    assistantFeatureEnabled &&
    (assistantAvailability.data?.available === true ||
      assistantAvailability.data?.module_enabled === true);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();
  // Keep the first render deterministic. The effect below applies the
  // viewport-specific shell after hydration without changing the tree shape
  // between server and client.
  const [isMobile, setIsMobile] = useState(false);
  useRequireEmailVerification(true);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 1024);
      // Close sidebar on mobile when resizing to desktop
      if (window.innerWidth >= 1024) {
        setSidebarOpen(false);
      }
    };

    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  const handleSidebarClose = useCallback(() => {
    setSidebarOpen(false);
  }, []);

  const handleMenuClick = useCallback(() => {
    setSidebarOpen((prev) => !prev);
  }, []);

  const handleAssistantToggle = useCallback(() => {
    setAssistantOpen((open) => {
      if (!open) setSidebarOpen(false);
      return !open;
    });
  }, []);

  const handleAssistantClose = useCallback(() => {
    setAssistantOpen(false);
  }, []);

  useEffect(() => {
    if (!assistantEnabled) setAssistantOpen(false);
  }, [assistantEnabled]);

  useEffect(() => {
    if (!isMobile || !sidebarOpen) return;

    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const previousOverflow = document.body.style.overflow;
    const panel = sidebarRef.current;
    const selector =
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

    const focusable = () =>
      Array.from(panel?.querySelectorAll<HTMLElement>(selector) || []).filter(
        (element) => element.offsetParent !== null,
      );

    document.body.style.overflow = "hidden";
    window.setTimeout(() => focusable()[0]?.focus(), 0);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        handleSidebarClose();
        return;
      }
      if (event.key !== "Tab") return;

      const items = focusable();
      if (!items.length) {
        event.preventDefault();
        panel?.focus();
        return;
      }

      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [handleSidebarClose, isMobile, sidebarOpen]);

  return (
    <div
      className="app-shell flex h-screen flex-col overflow-hidden bg-[hsl(var(--background))] text-foreground"
      data-surface={type === "admin" ? "management" : "occupancy"}
    >
      <Suspense fallback={<AppBarSkeleton />}>
        <Header
          onMenuClick={handleMenuClick}
          sidebarOpen={sidebarOpen}
          onAssistantToggle={handleAssistantToggle}
          assistantOpen={assistantOpen}
          assistantEnabled={assistantEnabled}
          type={type}
          logoHref="/?lobby=1"
        />
      </Suspense>
      <div className="flex min-h-0 flex-1">
        <AnimatePresence>
          {isMobile && sidebarOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-40 bg-black/40 lg:hidden"
              onClick={handleSidebarClose}
              aria-hidden="true"
            />
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait">
          {(isMobile ? sidebarOpen : !(assistantEnabled && assistantOpen)) && (
            <motion.div
              ref={sidebarRef}
              key="sidebar-container"
              initial={isMobile ? { x: "-100%" } : false}
              animate={{ x: 0 }}
              exit={isMobile ? { x: "-100%" } : undefined}
              transition={
                reduceMotion
                  ? { duration: 0 }
                  : { type: "spring", stiffness: 300, damping: 35 }
              }
              role={isMobile ? "dialog" : undefined}
              aria-modal={isMobile ? true : undefined}
              aria-label={isMobile ? "Workspace navigation" : undefined}
              tabIndex={isMobile ? -1 : undefined}
              className={cn(
                "flex-shrink-0",
                isMobile
                  ? "fixed inset-y-0 left-0 z-50 w-64 lg:hidden"
                  : "z-30 hidden h-full self-start overflow-hidden lg:block",
              )}
              style={{ willChange: "transform, width" }}
            >
              <Suspense fallback={<SidebarLoadingSkeleton />}>
                <Sidebar type={type} onMobileClose={handleSidebarClose} />
              </Suspense>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <RouteAnnouncer />
          <main
            className={cn(
              "min-h-0 flex-1 overflow-y-auto",
              "px-3 py-4 xs:px-4 xs:py-5 sm:px-5 sm:py-6 md:px-6 md:py-7 lg:px-7 lg:py-7 xl:px-9 xl:py-8",
            )}
          >
            <div
              className={cn(
                "mx-auto flex w-full max-w-[1440px] flex-col",
                "gap-4 xs:gap-5 sm:gap-5 md:gap-6",
              )}
            >
              <Suspense fallback={<PageSkeleton label="Loading workspace" />}>
                {children}
              </Suspense>
            </div>
          </main>
        </div>
        {assistantEnabled && assistantOpen && !isMobile ? (
          <aside
            aria-label="Enfold assistant"
            className="hidden h-full w-[min(28rem,40vw)] shrink-0 border-l border-[var(--vms-line)] bg-[var(--vms-surface)] p-4 lg:block"
          >
            <AiAssistant
              key={assistantScopeKey}
              layout="panel"
              onClose={handleAssistantClose}
            />
          </aside>
        ) : null}
      </div>
      {assistantEnabled ? (
        <SlideOver
          isOpen={assistantOpen && isMobile}
          onClose={handleAssistantClose}
          title="Enfold assistant"
          description="Ask about Enfold workflows or records available in your current Site and permissions."
          ariaLabel="Enfold assistant"
          size="full"
          bodyClassName="px-4 py-3 sm:px-5 sm:py-4"
        >
          <AiAssistant
            key={assistantScopeKey}
            layout="panel"
            hideHeader
          />
        </SlideOver>
      ) : null}
    </div>
  );
}
