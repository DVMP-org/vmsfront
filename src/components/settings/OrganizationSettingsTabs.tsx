"use client";

import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { useRef } from "react";

const sections = [
  { id: "general", label: "General details", href: "/organization/settings" },
  {
    id: "branding",
    label: "Branding",
    href: "/organization/settings/branding",
  },
  {
    id: "templates",
    label: "Email templates",
    href: "/organization/settings/templates",
  },
  {
    id: "notifications",
    label: "Notifications",
    href: "/organization/settings/notifications",
  },
  {
    id: "subscription",
    label: "Subscription",
    href: "/organization/settings/subscription",
  },
] as const;

export type OrganizationSettingsSection = (typeof sections)[number]["id"];

export function OrganizationSettingsTabs({
  active,
}: {
  active: OrganizationSettingsSection;
}) {
  const mobileMenu = useRef<HTMLDetailsElement>(null);
  const activeLabel = sections.find((section) => section.id === active)?.label;

  return (
    <div>
      <details
        ref={mobileMenu}
        className="group rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-[var(--vms-surface)] sm:hidden"
      >
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-3 text-sm font-semibold text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)] [&::-webkit-details-marker]:hidden">
          <span>Settings section: {activeLabel}</span>
          <ChevronDown
            aria-hidden="true"
            className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180"
          />
        </summary>
        <nav
          aria-label="Organization settings sections"
          className="border-t border-[var(--vms-line)] p-1"
        >
          {sections.map((section) => (
            <Link
              key={section.id}
              href={section.href}
              onClick={() => {
                if (mobileMenu.current) mobileMenu.current.open = false;
              }}
              aria-current={section.id === active ? "page" : undefined}
              className="block min-h-11 rounded-[var(--vms-radius-control)] px-3 py-3 text-sm text-[var(--vms-ink)] hover:bg-[var(--vms-surface-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)] aria-[current=page]:font-semibold"
            >
              {section.label}
            </Link>
          ))}
        </nav>
      </details>
      <nav
        aria-label="Organization settings sections"
        className="hidden border-b border-[var(--vms-line)] sm:grid sm:grid-cols-2 lg:grid-cols-5"
      >
        {sections.map((section) => {
          const selected = section.id === active;
          return (
            <Link
              key={section.id}
              href={section.href}
              aria-current={selected ? "page" : undefined}
              className={[
                "relative flex min-h-11 items-center justify-center px-3 text-center text-sm font-semibold",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)] focus-visible:ring-inset",
                selected
                  ? "text-[var(--vms-ink)] after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:bg-[var(--vms-active-accent)]"
                  : "text-[var(--vms-ink-muted)] hover:bg-[var(--vms-surface-subtle)] hover:text-[var(--vms-ink)]",
              ].join(" ")}
            >
              {section.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

export function organizationSettingsSectionFromPath(
  pathname: string | null,
): OrganizationSettingsSection {
  if (pathname?.startsWith("/organization/settings/branding"))
    return "branding";
  if (pathname?.startsWith("/organization/settings/templates")) {
    return "templates";
  }
  if (pathname?.startsWith("/organization/settings/notifications")) {
    return "notifications";
  }
  if (pathname?.startsWith("/organization/settings/subscription")) {
    return "subscription";
  }
  return "general";
}
