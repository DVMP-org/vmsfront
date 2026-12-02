"use client";

import { hydrate, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { BootSkeleton } from "@/components/ui/Skeleton";
import { useAuthStore } from "@/store/auth-store";
import {
  clearOfflineQueryCache,
  persistOfflineQueryCache,
  restoreOfflineQueryCache,
} from "@/lib/offline-query-cache";

const PERSIST_DEBOUNCE_MS = 800;

export function OfflineQueryPersistence({
  children,
}: {
  children: React.ReactNode;
}) {
  const queryClient = useQueryClient();
  const token = useAuthStore((state) => state.token);
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const hasHydrated = useAuthStore((state) => state._hasHydrated);
  const lastUserId = useRef<string | null>(null);
  const [restoredUserId, setRestoredUserId] = useState<string | null>(null);

  useEffect(() => {
    if (!hasHydrated) return;

    let cancelled = false;
    let restored = false;
    let persistTimer: ReturnType<typeof setTimeout> | undefined;
    let idleCallback: number | undefined;
    let unsubscribe: (() => void) | undefined;
    const previousUserId = lastUserId.current;
    lastUserId.current = userId;

    const clearPrivatePages = () => {
      if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
        return;
      }
      navigator.serviceWorker.controller?.postMessage({
        type: "CLEAR_PRIVATE_PAGES",
      });
    };

    const restore = async () => {
      if (previousUserId && previousUserId !== userId) {
        queryClient.clear();
        clearPrivatePages();
        await clearOfflineQueryCache(previousUserId);
      }

      if (!token || !userId) {
        setRestoredUserId(null);
        return;
      }

      setRestoredUserId(null);
      try {
        const snapshot = await restoreOfflineQueryCache(userId);
        if (!cancelled && snapshot) hydrate(queryClient, snapshot.state);
      } catch {
        // Offline persistence is an enhancement; the normal network flow stays available.
      }

      if (cancelled) return;
      restored = true;
      setRestoredUserId(userId);
      unsubscribe = queryClient.getQueryCache().subscribe(() => {
        if (!restored || cancelled) return;
        if (persistTimer) clearTimeout(persistTimer);
        persistTimer = setTimeout(() => {
          const idleWindow = window as Window & {
            requestIdleCallback?: (
              callback: IdleRequestCallback,
              options?: IdleRequestOptions,
            ) => number;
          };
          if (idleWindow.requestIdleCallback) {
            idleCallback = idleWindow.requestIdleCallback(() => {
              void persistOfflineQueryCache(userId, queryClient);
            }, { timeout: 2000 });
          } else {
            void persistOfflineQueryCache(userId, queryClient);
          }
        }, PERSIST_DEBOUNCE_MS);
      });
    };

    void restore();
    return () => {
      cancelled = true;
      restored = false;
      if (persistTimer) clearTimeout(persistTimer);
      const idleWindow = window as Window & {
        cancelIdleCallback?: (callbackId: number) => void;
      };
      if (idleCallback !== undefined) {
        idleWindow.cancelIdleCallback?.(idleCallback);
      }
      unsubscribe?.();
    };
  }, [hasHydrated, queryClient, token, userId]);

  if (token && userId && restoredUserId !== userId) {
    return <BootSkeleton label="Restoring saved workspace" />;
  }

  return children;
}
