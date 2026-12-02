"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Download, X } from "lucide-react";
import { Button } from "@/components/ui/Button";

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export function PwaInstallPrompt() {
  const [installPrompt, setInstallPrompt] =
    useState<InstallPromptEvent | null>(null);
  const [isIosInstall, setIsIosInstall] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [showIosSteps, setShowIosSteps] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const displayMode = window.matchMedia("(display-mode: standalone)");
    const standalone =
      displayMode.matches ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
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

  if (isInstalled || dismissed || (!installPrompt && !isIosInstall)) return null;

  const install = async () => {
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      setInstallPrompt(null);
      if (choice.outcome === "accepted") setIsInstalled(true);
      else setDismissed(true);
      return;
    }
    setShowIosSteps(true);
  };

  return (
    <aside
      aria-label="Install VMS Core"
      className="fixed inset-x-3 bottom-3 z-[80] mx-auto max-w-sm rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4 text-[var(--vms-ink)] shadow-[var(--vms-shadow-overlay)] sm:inset-x-auto sm:right-5 sm:bottom-5"
    >
      <div className="flex items-start gap-3">
        <Image
          src="/icon-192.png"
          alt=""
          className="h-10 w-10 rounded-lg"
          width={40}
          height={40}
          unoptimized
        />
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold">Install VMS Core</h2>
          <p className="mt-1 text-xs leading-5 text-[var(--vms-ink-muted)]">
            Keep your workspace close and reopen it from your home screen.
          </p>
        </div>
        <button
          type="button"
          aria-label="Dismiss install prompt"
          onClick={() => setDismissed(true)}
          className="-mr-1 -mt-1 inline-flex h-9 w-9 items-center justify-center rounded-md text-[var(--vms-ink-muted)] hover:bg-[var(--vms-surface-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
        >
          <X aria-hidden="true" className="h-4 w-4" />
        </button>
      </div>

      {showIosSteps ? (
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-xs leading-5 text-[var(--vms-ink-muted)]">
          <li>Tap Share in Safari.</li>
          <li>Choose Add to Home Screen, then tap Add.</li>
        </ol>
      ) : null}

      <div className="mt-3 flex justify-end">
        <Button
          size="sm"
          leftNode={<Download aria-hidden="true" className="h-4 w-4" />}
          onClick={install}
        >
          {isIosInstall ? "How to install" : "Install app"}
        </Button>
      </div>
    </aside>
  );
}
