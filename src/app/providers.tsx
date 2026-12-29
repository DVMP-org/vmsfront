"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/lib/query-client";
import { Toaster } from "sonner";
import { useEffect } from "react";
import { useAuthStore } from "@/store/auth-store";
import { apiClient } from "@/lib/api-client";
import { ThemeProvider } from "@/components/ThemeProvider";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { OneSignalWebPush } from "@/features/notifications/OneSignalWebPush";
import { PwaInstallPrompt } from "@/components/layout/PwaInstallPrompt";

export function Providers({ children }: { children: React.ReactNode }) {
  const token = useAuthStore((state) => state.token);

  useEffect(() => {
    if (token) {
      apiClient.setToken(token);
    }
  }, [token]);

  useEffect(() => {
    if (typeof indexedDB === "undefined") return;

    // Remove snapshots written by the former offline workspace feature.
    indexedDB.deleteDatabase("enfold-offline-cache");
  }, []);

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      process.env.NODE_ENV === "production"
    ) {
      const register = async () => {
        try {
          await navigator.serviceWorker.register("/OneSignalSDKWorker.js");
        } catch (error) {
          console.error("Service worker registration failed", error);
        }
      };
      register();
    }
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <ErrorBoundary>
        <ThemeProvider>
          <OneSignalWebPush>
            {children}
            <PwaInstallPrompt />
            <Toaster
              position="bottom-right"
              richColors
              closeButton
              containerAriaLabel="Notifications"
              offset={{
                bottom: "calc(1rem + env(safe-area-inset-bottom))",
                right: 16,
              }}
              mobileOffset={{
                bottom: "calc(0.75rem + env(safe-area-inset-bottom))",
                left: 12,
                right: 12,
              }}
              style={{ zIndex: 120 }}
            />
          </OneSignalWebPush>
        </ThemeProvider>
      </ErrorBoundary>
    </QueryClientProvider>
  );
}
