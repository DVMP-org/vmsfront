"use client";

import { useMemo, useState } from "react";
import {
  Accessibility,
  Bath,
  BedDouble,
  Check,
  ChefHat,
  ConciergeBell,
  Search,
  ShieldCheck,
  Sparkles,
  Trees,
  Wifi,
  X,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/utils";
import type { AmenityOption } from "../api";

/**
 * A pictogram per amenity group, so the list reads as "what kind of thing" at a
 * glance instead of eight identical rows of chips. Unknown groups keep a
 * useful fallback icon and remain selectable.
 */
const GROUP_ICONS: Record<string, LucideIcon> = {
  comfort: BedDouble,
  connectivity: Wifi,
  kitchen: ChefHat,
  bathroom: Bath,
  outdoor: Trees,
  access: Accessibility,
  safety: ShieldCheck,
  services: ConciergeBell,
};

/** Select room amenities from the server's vocabulary without hiding choices. */
export function AmenityPicker({
  options,
  selected,
  onToggle,
  isLoading,
  isError,
}: {
  options: AmenityOption[];
  selected: string[];
  onToggle: (code: string) => void;
  isLoading: boolean;
  isError: boolean;
}) {
  const [query, setQuery] = useState("");

  const selectedOptions = useMemo(
    () =>
      selected.map((code) => ({
        code,
        label:
          options.find((option) => option.code === code)?.label ??
          code.replaceAll("_", " "),
      })),
    [options, selected],
  );

  const groups = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const filteredOptions = normalizedQuery
      ? options.filter((option) =>
          `${option.label} ${option.code} ${option.group_label}`
            .toLowerCase()
            .includes(normalizedQuery),
        )
      : options;

    const grouped = new Map<
      string,
      { label: string; items: AmenityOption[] }
    >();
    for (const option of filteredOptions) {
      const entry = grouped.get(option.group) ?? {
        label: option.group_label,
        items: [],
      };
      entry.items.push(option);
      grouped.set(option.group, entry);
    }
    return [...grouped.entries()];
  }, [options, query]);

  if (isLoading) {
    return (
      <div
        role="status"
        className="rounded-md border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] px-3 py-3 text-sm text-[var(--vms-ink-muted)]"
      >
        Loading room amenities…
      </div>
    );
  }

  if (isError) {
    return (
      <p className="rounded-md border border-[var(--vms-warning)] bg-[var(--vms-warning-subtle)] px-3 py-3 text-sm text-[var(--vms-warning)]">
        Amenities could not be loaded. You can still save the room.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <section
        aria-labelledby="selected-room-amenities"
        className="rounded-md border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] p-3"
      >
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3
            id="selected-room-amenities"
            className="text-sm font-semibold text-[var(--vms-ink)]"
          >
            Selected amenities
            <span className="ml-2 rounded-full bg-[var(--vms-surface)] px-2 py-0.5 text-xs font-medium text-[var(--vms-ink-muted)]">
              {selected.length}
            </span>
          </h3>
          {selected.length > 0 ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => selected.forEach(onToggle)}
              className="min-h-9 px-2 text-xs"
            >
              Clear all
            </Button>
          ) : null}
        </div>

        {selectedOptions.length > 0 ? (
          <ul className="flex flex-wrap gap-2" aria-label="Chosen amenities">
            {selectedOptions.map((option) => (
              <li
                key={option.code}
                className="inline-flex min-h-9 max-w-full items-center gap-1 rounded-full border border-[var(--vms-action)] bg-[var(--vms-surface)] pl-3 pr-1 text-xs font-medium text-[var(--vms-ink)]"
              >
                <span className="truncate">{option.label}</span>
                <button
                  type="button"
                  aria-label={`Remove ${option.label}`}
                  onClick={() => onToggle(option.code)}
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-[var(--vms-ink-muted)] transition-colors hover:bg-[var(--vms-surface-subtle)] hover:text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-[var(--vms-ink-muted)]">
            None selected. Choose the features this room offers below.
          </p>
        )}
      </section>

      <Input
        label="Find an amenity"
        type="search"
        placeholder="Search by name or category"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        leftNode={<Search className="h-4 w-4" aria-hidden="true" />}
        rightNode={
          query ? (
            <button
              type="button"
              aria-label="Clear amenity search"
              onClick={() => setQuery("")}
              className="grid h-8 w-8 place-items-center rounded text-[var(--vms-ink-muted)] hover:bg-[var(--vms-surface-subtle)] hover:text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null
        }
      />

      {options.length === 0 ? (
        <p className="rounded-md border border-dashed border-[var(--vms-line-strong)] px-3 py-4 text-sm text-[var(--vms-ink-muted)]">
          No room amenities are configured yet.
        </p>
      ) : groups.length === 0 ? (
        <div className="rounded-md border border-dashed border-[var(--vms-line-strong)] px-3 py-4 text-sm text-[var(--vms-ink-muted)]">
          <p>No amenities match “{query}”.</p>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setQuery("")}
            className="mt-1 min-h-9 px-2"
          >
            Clear search
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {groups.map(([key, group]) => {
            const Icon = GROUP_ICONS[key] ?? Sparkles;
            const headingId = `room-amenities-${key}`;

            return (
              <section
                key={key}
                aria-labelledby={headingId}
                className="space-y-2"
              >
                <div className="flex items-center gap-2">
                  <Icon
                    aria-hidden="true"
                    className="h-4 w-4 text-[var(--vms-ink-muted)]"
                  />
                  <h3
                    id={headingId}
                    className="text-xs font-semibold uppercase tracking-wide text-[var(--vms-ink-muted)]"
                  >
                    {group.label}
                  </h3>
                  <span className="text-xs text-[var(--vms-ink-muted)]">
                    {group.items.length}
                  </span>
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  {group.items.map((option) => {
                    const active = selected.includes(option.code);

                    return (
                      <button
                        key={option.code}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onToggle(option.code)}
                        className={cn(
                          "flex min-h-11 items-center gap-3 rounded-[var(--vms-radius-control)] border px-3 py-2 text-left text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)] focus-visible:ring-offset-2",
                          active
                            ? "border-[var(--vms-action)] bg-[var(--vms-action)] text-[var(--vms-on-action)]"
                            : "border-[var(--vms-line-strong)] bg-[var(--vms-surface)] text-[var(--vms-ink)] hover:border-[var(--vms-ink-muted)] hover:bg-[var(--vms-surface-subtle)]",
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className={cn(
                            "grid h-5 w-5 shrink-0 place-items-center rounded border",
                            active
                              ? "border-[var(--vms-on-action)] bg-[var(--vms-on-action)] text-[var(--vms-action)]"
                              : "border-[var(--vms-line-strong)] bg-[var(--vms-surface)] text-transparent",
                          )}
                        >
                          <Check className="h-3.5 w-3.5" />
                        </span>
                        <span className="min-w-0 flex-1">{option.label}</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
