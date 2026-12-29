"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Download, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  useDismissPwaInstallPrompt,
  usePwaInstallPromptPreference,
} from "@/features/pwa/queries";
import { useAuthStore } from "@/store/auth-store";
import { useHasOpenOverlay } from "@/hooks/use-has-open-overlay";

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export function PwaInstallPrompt() {
  const overlayOpen = useHasOpenOverlay();
  const authenticated = useAuthStore((state) => state.isAuthenticated);
  const authHydrated = useAuthStore((state) => state._hasHydrated);
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(
    null,
  );
  const [isIosInstall, setIsIosInstall] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [showIosSteps, setShowIosSteps] = useState(false);
  const [hiddenForSession, setHiddenForSession] = useState(false);
  const [dismissalError, setDismissalError] = useState(false);
  const preference = usePwaInstallPromptPreference(
    userId,
    authHydrated && authenticated && Boolean(installPrompt || isIosInstall),
  );
  const dismissMutation = useDismissPwaInstallPrompt(userId);

  useEffect(() => {
    const displayMode = window.matchMedia("(display-mode: standalone)");
    const standalone =
      displayMode.matches ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
    const ios =
      /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

    setIsInstalled(standalone);
    setIsIosInstall(ios && !standalone);

    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setInstallPrompt(null);
      setShowIosSteps(false);
    };

    window.addEventListener(
      "beforeinstallprompt",
      onBeforeInstallPrompt as EventListener,
    );
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        onBeforeInstallPrompt as EventListener,
      );
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  useEffect(() => {
    setHiddenForSession(false);
    setDismissalError(false);
  }, [userId]);

  const eligible = Boolean(installPrompt || isIosInstall);
  if (
    overlayOpen ||
    isInstalled ||
    hiddenForSession ||
    !authHydrated ||
    !authenticated ||
    !userId ||
    !eligible ||
    preference.isPending ||
    preference.data?.dismissed
  ) {
    return null;
  }

  const install = async () => {
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      setInstallPrompt(null);
      if (choice.outcome === "accepted") setIsInstalled(true);
      else setHiddenForSession(true);
      return;
    }
    setShowIosSteps(true);
  };

  const dismiss = async () => {
    setDismissalError(false);
    try {
      await dismissMutation.mutateAsync();
      setHiddenForSession(true);
    } catch {
      setDismissalError(true);
    }
  };

  return (
    <aside
      aria-label="Install Enfold"
      className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-[80] mx-auto w-[calc(100vw-1.5rem)] max-w-sm rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-2.5 text-[var(--vms-ink)] shadow-[var(--vms-shadow-overlay)] sm:inset-x-auto sm:right-5 sm:bottom-5 sm:w-auto"
    >
      <div className="flex items-center gap-2">
        <Image
          src="/icon-192.png"
          alt=""
          className="h-8 w-8 shrink-0 rounded-md"
          width={32}
          height={32}
          unoptimized
        />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-semibold">Install Enfold</h2>
          <p className="hidden truncate text-xs leading-4 text-[var(--vms-ink-muted)] sm:block">
            Quick access to your workspace
          </p>
        </div>
        <Button
          size="sm"
          className="min-h-11 shrink-0"
          leftNode={<Download aria-hidden="true" className="h-4 w-4" />}
          onClick={install}
          aria-expanded={isIosInstall ? showIosSteps : undefined}
          aria-controls={isIosInstall ? "pwa-install-steps" : undefined}
        >
          {isIosInstall ? "How to install" : "Install app"}
        </Button>
        <button
          type="button"
          aria-label="Dismiss install prompt"
          onClick={() => void dismiss()}
          disabled={dismissMutation.isPending}
          aria-busy={dismissMutation.isPending}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-[var(--vms-ink-muted)] transition-colors duration-[var(--vms-motion)] hover:bg-[var(--vms-surface-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
        >
          <X aria-hidden="true" className="h-4 w-4" />
        </button>
      </div>

      {dismissalError ? (
        <p
          role="alert"
          className="mt-2 px-2 text-xs leading-5 text-[var(--vms-danger)]"
        >
          Could not save this preference. Try again.
        </p>
      ) : null}

      {isIosInstall ? (
        <ol
          id="pwa-install-steps"
          hidden={!showIosSteps}
          className="mt-2 space-y-1 border-t border-[var(--vms-line)] px-2 pt-2 text-xs leading-5 text-[var(--vms-ink-muted)]"
        >
          <li>1. Tap Share in Safari.</li>
          <li>2. Choose Add to Home Screen, then tap Add.</li>
        </ol>
      ) : null}
    </aside>
  );
}
