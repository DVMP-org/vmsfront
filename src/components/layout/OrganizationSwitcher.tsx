"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Building2, Check, ChevronDown, Plus } from "lucide-react";
import {
  useCurrentOrganization,
  useMyOrganizations,
} from "@/hooks/use-organization";
import { buildSubdomainUrl } from "@/lib/subdomain-utils";
import { initials } from "@/lib/strings";
import { cn } from "@/lib/utils";

export function OrganizationSwitcher({
  compact = false,
}: {
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const router = useRouter();
  const { organization } = useCurrentOrganization();
  const { data: organizations = [], isLoading } = useMyOrganizations();
  const otherOrganizations = organizations.filter(
    (item) => item.id !== organization?.id,
  );

  useEffect(() => {
    if (!open) return;

    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  function switchOrganization(slug: string) {
    setOpen(false);
    window.location.assign(buildSubdomainUrl(slug, "/"));
  }

  // The current organization is already selected, but its row is still an
  // entry point: opening it enters that organization's workspace instead of
  // leaving the picker inert. The workspace lives on this host, so it is an
  // in-app navigation; only a different organization needs a full load.
  function openOrganizationWorkspace() {
    if (!organization?.slug) return;
    setOpen(false);
    router.push("/organization");
  }

  return (
    <div className="relative min-w-0" ref={containerRef}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="global-organization-switcher"
        aria-label={`Current organization: ${organization?.name || "Choose organization"}. Open organization switcher`}
        className={cn(
          "flex min-h-11 max-w-[min(16rem,calc(100vw-9rem))] items-center gap-2 rounded-md px-2.5 py-1 text-left text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E85D3F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#1F2933]",
          compact
            ? "bg-white/[0.06]"
            : "border border-white/15 bg-white/[0.06]",
        )}
      >
        <OrganizationMark
          name={organization?.name}
          logoUrl={organization?.logo_url}
        />
        <span className="hidden min-w-0 flex-1 sm:block">
          <span
            className={cn(
              "block font-semibold",
              compact
                ? "line-clamp-2 break-words text-sm leading-4"
                : "line-clamp-2 break-words text-xs leading-4",
            )}
            title={organization?.name || "Choose organization"}
          >
            {organization?.name || "Choose organization"}
          </span>
          {!compact ? (
            <span className="mt-0.5 block truncate text-[10px] text-white/60">
              {organization?.slug || "Organization"}
            </span>
          ) : null}
        </span>
        <ChevronDown
          className={cn(
            "h-3.5 w-3.5 shrink-0 text-white/60 transition-transform",
            open && "rotate-180",
          )}
          aria-hidden="true"
        />
      </button>

      {open ? (
        <div
          id="global-organization-switcher"
          className={cn(
            "absolute z-50 mt-2 w-[min(20rem,calc(100vw-2rem))] rounded-lg border border-[#DDE2E6] bg-white p-2 text-[#1F2933] shadow-xl",
            compact ? "right-0" : "left-0",
          )}
        >
          <p className="px-2 pb-1.5 pt-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#667280]">
            Current organization
          </p>
          {/* The row navigates by absolute subdomain URL, so it can only be an
              action once the current organization's slug is known. */}
          <button
            type="button"
            onClick={openOrganizationWorkspace}
            disabled={!organization?.slug}
            aria-label={`Open ${organization?.name || "current organization"} organization workspace`}
            className="flex min-h-11 w-full items-center gap-2.5 rounded-md bg-[#F5F7F8] px-2.5 py-2 text-left transition hover:bg-[#EEF1F3] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8402A]"
          >
            <OrganizationMark
              name={organization?.name}
              logoUrl={organization?.logo_url}
            />
            <span
              className="line-clamp-2 min-w-0 flex-1 break-words text-sm font-semibold leading-5"
              title={organization?.name || "Organization"}
            >
              {organization?.name || "Organization"}
            </span>
            <Check
              className="h-4 w-4 shrink-0 text-[#137A4B]"
              aria-hidden="true"
            />
          </button>

          {isLoading ? (
            <p role="status" className="px-2 py-3 text-xs text-[#667280]">
              Loading organizations…
            </p>
          ) : null}

          {otherOrganizations.length > 0 ? (
            <>
              <p className="px-2 pb-1.5 pt-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#667280]">
                Switch organization
              </p>
              <div className="space-y-0.5">
                {otherOrganizations.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => switchOrganization(item.slug)}
                    className="flex min-h-11 w-full items-center gap-2.5 rounded-md px-2 text-left text-sm transition hover:bg-[#F5F7F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8402A]"
                  >
                    <OrganizationMark
                      name={item.name}
                      logoUrl={item.logo_url}
                    />
                    <span
                      className="line-clamp-2 min-w-0 flex-1 break-words leading-4"
                      title={item.name}
                    >
                      {item.name}
                    </span>
                  </button>
                ))}
              </div>
            </>
          ) : null}

          <div className="my-2 border-t border-[#E5E7EB]" />
          <Link
            href="/organizations"
            prefetch={false}
            onClick={() => setOpen(false)}
            className="flex min-h-11 items-center gap-2.5 rounded-md px-2 text-sm font-medium transition hover:bg-[#F5F7F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8402A]"
          >
            <Building2 className="h-4 w-4" aria-hidden="true" />
            All organizations
          </Link>
          <Link
            href="/organizations/create"
            prefetch={false}
            onClick={() => setOpen(false)}
            className="flex min-h-11 items-center gap-2.5 rounded-md px-2 text-sm font-medium transition hover:bg-[#F5F7F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8402A]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add organization
          </Link>
        </div>
      ) : null}
    </div>
  );
}

function OrganizationMark({
  name,
  logoUrl,
}: {
  name?: string | null;
  logoUrl?: string | null;
}) {
  if (logoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={logoUrl}
        alt=""
        className="h-7 w-7 shrink-0 rounded-md object-cover ring-1 ring-white/20"
      />
    );
  }

  return (
    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-[#E85D3F] text-[10px] font-bold text-white">
      {initials(name || "Organization", "O")}
    </span>
  );
}
