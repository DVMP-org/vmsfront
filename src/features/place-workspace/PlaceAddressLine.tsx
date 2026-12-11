"use client";

import { useEffect, useState } from "react";
import { Eye, EyeOff, MapPin } from "lucide-react";

export function PlaceAddressLine({
  placeId,
  address,
}: {
  placeId: string;
  address: string | null | undefined;
}) {
  const value = address?.trim() ?? "";
  const key = `vms:place-address-hidden:${placeId}`;
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    try {
      setHidden(window.localStorage.getItem(key) === "true");
    } catch {
      setHidden(false);
    }
  }, [key]);

  if (!value) return null;

  return (
    <div className="mt-4 flex items-center gap-2 text-sm text-[var(--vms-ink-muted)]">
      <MapPin aria-hidden className="size-4 shrink-0" />
      <span className="min-w-0 flex-1 truncate">
        {hidden ? "Address hidden" : value}
      </span>
      <button
        type="button"
        aria-pressed={hidden}
        aria-label={hidden ? "Show place address" : "Hide place address"}
        onClick={() => {
          const next = !hidden;
          setHidden(next);
          try {
            window.localStorage.setItem(key, String(next));
          } catch {
            // The address remains usable when storage is unavailable.
          }
        }}
        className="grid size-8 shrink-0 place-items-center rounded-md text-[var(--vms-ink-muted)] transition hover:bg-[var(--vms-surface-subtle)] hover:text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
      >
        {hidden ? (
          <Eye aria-hidden className="size-4" />
        ) : (
          <EyeOff aria-hidden className="size-4" />
        )}
      </button>
    </div>
  );
}
