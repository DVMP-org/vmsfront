"use client";

import { useSyncExternalStore } from "react";

const OVERLAY_SELECTOR =
  '[data-overlay-root], [role="dialog"][aria-modal="true"]';

function overlayIsOpen() {
  return (
    typeof document !== "undefined" &&
    document.querySelector(OVERLAY_SELECTOR) !== null
  );
}

function subscribe(onStoreChange: () => void) {
  const observer = new MutationObserver(onStoreChange);
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["data-overlay-root", "aria-modal", "role"],
  });
  return () => observer.disconnect();
}

/**
 * Track whether a modal, drawer or other modal dialog is present in the DOM.
 *
 * Overlays render through portals, so a DOM observer is the one shared source
 * for global surfaces (install prompt, toast placement) that must yield to them.
 */
export function useHasOpenOverlay() {
  return useSyncExternalStore(subscribe, overlayIsOpen, () => false);
}
