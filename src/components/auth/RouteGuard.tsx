"use client";

import { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuthStore } from "@/store/auth-store";
import { BootSkeleton } from "@/components/ui/Skeleton";

interface RouteGuardProps {
  children: React.ReactNode;
}

export function RouteGuard({ children }: RouteGuardProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated, user, token, _hasHydrated } = useAuthStore();

  useEffect(() => {
    if (!_hasHydrated) {
      return;
    }

    if ((!isAuthenticated || !token) && !pathname?.startsWith("/auth")) {
      const loginUrl = new URL("/auth/login", window.location.origin);
      loginUrl.searchParams.set("redirect_to", pathname || "/");
      router.replace(loginUrl.pathname + loginUrl.search);
    }
  }, [isAuthenticated, token, user, pathname, router, _hasHydrated]);

  // Keep the branded boot loader visible until persisted auth state and the
  // shared cookie have reconciled. Page and workspace skeletons can then take
  // over without appearing before the app's preloader on a hard reload.
  if (!_hasHydrated) {
    return <BootSkeleton label="Loading VMS Core" />;
  }

  // Middleware is the authoritative server-side gate. Route-level loading
  // begins once the client has a stable auth state.
  return <>{children}</>;
}
