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
import { OfflineStatus } from "@/components/layout/OfflineStatus";
import { OfflineQueryPersistence } from "@/components/layout/OfflineQueryPersistence";
import { PwaInstallPrompt } from "@/components/layout/PwaInstallPrompt";

export function Providers({ children }: { children: React.ReactNode }) {
  const token = useAuthStore((state) => state.token);

  useEffect(() => {
    if (token) {
      apiClient.setToken(token);
    }
  }, [token]);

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
          <OfflineStatus />
          <OneSignalWebPush>
            <OfflineQueryPersistence>{children}</OfflineQueryPersistence>
            <PwaInstallPrompt />
            <Toaster position="bottom-right" richColors />
          </OneSignalWebPush>
        </ThemeProvider>
      </ErrorBoundary>
    </QueryClientProvider>
  );
}
