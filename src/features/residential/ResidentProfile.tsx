"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Building2, CalendarDays, Mail, UsersRound } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDate } from "@/lib/datetime";
import { humanize, initials } from "@/lib/strings";
import { parseApiError } from "@/lib/error-utils";

import { residentialApi } from "./api";
import { ResidentialShell, useResidentialAccess } from "./ResidentialShell";

function statusTone(status: string) {
  if (status === "active") return "success" as const;
  if (status === "pending") return "warning" as const;
  if (status === "suspended") return "danger" as const;
  return "neutral" as const;
}

export function ResidentProfile({
  relationshipId,
}: {
  relationshipId: string;
}) {
  const { contextKey, selectedSite, profile } = useResidentialAccess();
  const relationship = useQuery({
    queryKey: ["residential", contextKey, "relationship", relationshipId],
    queryFn: () => residentialApi.relationship(relationshipId),
    enabled: !!selectedSite?.id && !!relationshipId,
    retry: false,
  });
  const resident = relationship.data;
  const household = useQuery({
    queryKey: ["residential", contextKey, "household", resident?.place.id],
    queryFn: () =>
      residentialApi.relationships({
        place_id: resident!.place.id,
        status: "active",
      }),
    enabled: !!resident,
    retry: false,
  });

  return (
    <ResidentialShell
      title="Resident profile"
      description="Contact information and occupancy details."
    >
      <Link
        href="/admin/residential/occupancies"
        className="inline-flex min-h-11 items-center gap-2 rounded-[var(--vms-radius-control)] text-sm font-medium text-[var(--vms-ink-muted)] transition-colors hover:text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)] focus-visible:ring-offset-2"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to residents
      </Link>

      {relationship.isPending && !resident ? (
        <section
          role="status"
          aria-label="Loading resident details"
          className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]"
        >
          <div className="space-y-5">
            <div className="flex items-center gap-4 rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-5 sm:p-6">
              <Skeleton className="h-16 w-16 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-6 w-48 max-w-full" />
                <Skeleton className="h-4 w-64 max-w-full" />
              </div>
            </div>
            <Skeleton className="h-48 w-full rounded-[var(--vms-radius-surface)]" />
          </div>
          <Skeleton className="h-64 w-full rounded-[var(--vms-radius-surface)]" />
        </section>
      ) : null}

      {relationship.isError && !resident ? (
        <InlineAlert
          tone="danger"
          title="Resident details could not be loaded"
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => relationship.refetch()}
            >
              Retry
            </Button>
          }
        >
          {parseApiError(relationship.error).message}
        </InlineAlert>
      ) : null}

      {relationship.isError && resident ? (
        <InlineAlert
          tone="warning"
          title="Showing saved resident details"
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => relationship.refetch()}
            >
              Retry
            </Button>
          }
        >
          The latest refresh failed. The resident record below may be out of date.
        </InlineAlert>
      ) : null}

      {resident ? (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-5">
            <section className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-5 sm:p-6">
              <div className="flex flex-wrap items-start gap-4">
                <span
                  aria-hidden="true"
                  className="grid h-16 w-16 shrink-0 place-items-center rounded-full border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] text-lg font-semibold text-[var(--vms-ink-muted)]"
                >
                  {initials(resident.party.display_name)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-semibold tracking-[-0.02em] text-[var(--vms-ink)]">
                      {resident.party.display_name}
                    </h2>
                    <StatusBadge tone={statusTone(resident.status)}>
                      {humanize(resident.status)}
                    </StatusBadge>
                  </div>
                  <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
                    {resident.place.name} · {humanize(resident.role)}
                  </p>
                </div>
              </div>
            </section>

            <section className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-5 sm:p-6">
              <h2 className="text-sm font-semibold text-[var(--vms-ink)]">
                Contact information
              </h2>
              <div className="mt-3 flex items-start gap-3 rounded-[var(--vms-radius-control)] bg-[var(--vms-surface-subtle)] p-3">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[var(--vms-ink-muted)]" aria-hidden="true" />
                {resident.party.email ? (
                  <a
                    href={`mailto:${resident.party.email}`}
                    className="break-all text-sm text-[var(--vms-ink)] underline decoration-[var(--vms-line-strong)] underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                  >
                    {resident.party.email}
                  </a>
                ) : (
                  <p className="text-sm text-[var(--vms-ink-muted)]">
                    No email address recorded.
                  </p>
                )}
              </div>
            </section>

            <section className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-5 sm:p-6">
              <h2 className="text-sm font-semibold text-[var(--vms-ink)]">
                Occupancy
              </h2>
              <dl className="mt-3 divide-y divide-[var(--vms-line)]">
                <div className="flex items-start gap-3 py-3">
                  <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--vms-ink-muted)]" aria-hidden="true" />
                  <div>
                    <dt className="text-xs font-medium text-[var(--vms-ink-muted)]">
                      Place and role
                    </dt>
                    <dd className="mt-0.5 text-sm text-[var(--vms-ink)]">
                      {resident.place.name} · {humanize(resident.role)}
                    </dd>
                  </div>
                </div>
                <div className="flex items-start gap-3 py-3">
                  <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-[var(--vms-ink-muted)]" aria-hidden="true" />
                  <div>
                    <dt className="text-xs font-medium text-[var(--vms-ink-muted)]">
                      Occupancy period
                    </dt>
                    <dd className="mt-0.5 text-sm text-[var(--vms-ink)]">
                      {resident.effective_from
                        ? formatDate(resident.effective_from, profile.data?.site_timezone)
                        : "Start date unavailable"}
                      {" – "}
                      {resident.effective_to
                        ? formatDate(resident.effective_to, profile.data?.site_timezone)
                        : "Ongoing"}
                    </dd>
                  </div>
                </div>
              </dl>
            </section>
          </div>

          <section className="h-fit rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-5 sm:p-6">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--vms-ink)]">
              <UsersRound className="h-4 w-4 text-[var(--vms-action)]" aria-hidden="true" />
              Household members
            </h2>

            {household.isPending && !household.data ? (
              <div className="mt-4 space-y-3" role="status" aria-label="Loading household members">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : null}

            {household.isError && !household.data ? (
              <InlineAlert
                tone="danger"
                title="Household members could not be loaded"
                className="mt-4"
                action={
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => household.refetch()}
                  >
                    Retry
                  </Button>
                }
              >
                {parseApiError(household.error).message}
              </InlineAlert>
            ) : null}

            {household.isError && household.data ? (
              <InlineAlert
                tone="warning"
                title="Showing saved household members"
                className="mt-4"
                action={
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => household.refetch()}
                  >
                    Retry
                  </Button>
                }
              >
                The latest household refresh failed.
              </InlineAlert>
            ) : null}

            {household.data?.items.length ? (
              <div className="mt-3 divide-y divide-[var(--vms-line)]">
                {household.data.items.map((member) => (
                  <Link
                    key={member.id}
                    href={`/admin/residential/occupancies/${encodeURIComponent(member.id)}`}
                    className="flex min-h-12 items-center justify-between gap-3 rounded-[var(--vms-radius-control)] py-3 text-sm transition-colors hover:bg-[var(--vms-surface-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                  >
                    <span className="min-w-0 truncate font-medium text-[var(--vms-ink)]">
                      {member.party.display_name}
                    </span>
                    <span className="shrink-0 text-xs text-[var(--vms-ink-muted)]">
                      {humanize(member.role)}
                    </span>
                  </Link>
                ))}
              </div>
            ) : null}

            {household.isSuccess && household.data.items.length === 0 ? (
              <p className="mt-4 rounded-[var(--vms-radius-control)] bg-[var(--vms-surface-subtle)] px-3 py-4 text-sm text-[var(--vms-ink-muted)]">
                No active household members are recorded for this place.
              </p>
            ) : null}
          </section>
        </div>
      ) : null}
    </ResidentialShell>
  );
}
