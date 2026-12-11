"use client";

import Link from "next/link";

import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { domainExperience, type DomainUseCase } from "@/config/domains";
import { formatMoneyWithCode } from "@/lib/currency";
import { formatDate } from "@/lib/datetime";
import { titleCase } from "@/lib/strings";
import type { Place } from "@/features/places/api";

import {
  cadenceLabel,
  leaseStatusLabel,
  leaseStatusTone,
  leaseIsLive,
  leaseTermLabel,
} from "../lib";
import { usePlaceLeases } from "../queries";

type LeaseDomain = Exclude<DomainUseCase, "hospitality">;

export function placeLeaseSectionTitle(useCase: LeaseDomain): string {
  switch (useCase) {
    case "residential":
      return "Occupancy & lease offer details";
    case "commercial":
      return "Lease & offer details";
    case "mixed_use":
      return "Leases & agreements";
  }
}

function leaseRegisterHref(useCase: LeaseDomain): string | null {
  const experience = domainExperience(useCase);
  const leaseItem = experience?.navigation
    .flatMap((group) =>
      group.items.flatMap((item) => [item, ...(item.children ?? [])]),
    )
    .find((item) => item.module === "leases");
  return leaseItem?.href ?? null;
}

export function PlaceLeaseDetails({
  siteId,
  place,
  useCase,
  canListLeases,
  siteTimezone,
  queryEnabled = true,
}: {
  siteId: string;
  place: Place;
  useCase: LeaseDomain;
  canListLeases: boolean;
  siteTimezone?: string | null;
  queryEnabled?: boolean;
}) {
  const query = usePlaceLeases(siteId, place.id, canListLeases && queryEnabled);
  const experience = domainExperience(useCase);
  const placeNoun =
    useCase === "residential"
      ? "unit"
      : useCase === "commercial"
        ? "space"
        : "place";
  const activityLabel =
    experience?.terminology.tenancies.toLowerCase() ?? "agreements";
  const registerHref = leaseRegisterHref(useCase);
  const leases = [...(query.data?.items ?? [])]
    .sort((left, right) => {
      const livePriority =
        Number(leaseIsLive(right.status)) - Number(leaseIsLive(left.status));
      return (
        livePriority ||
        Date.parse(right.updated_at) - Date.parse(left.updated_at)
      );
    })
    .slice(0, 5);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[var(--vms-ink-muted)]">
            Leaseability
          </p>
          <p className="mt-1 text-sm text-[var(--vms-ink)]">
            {place.leaseable
              ? `This ${placeNoun} can be leased.`
              : `This ${placeNoun} is not configured for leasing.`}
          </p>
        </div>
        <StatusBadge tone={place.leaseable ? "success" : "neutral"}>
          {place.leaseable ? "Leaseable" : "Not leaseable"}
        </StatusBadge>
      </div>

      {place.leaseable ? (
        <>
          <dl className="grid gap-x-6 gap-y-3 rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] p-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-[var(--vms-ink-muted)]">
                Default rent
              </dt>
              <dd className="mt-1 font-semibold tabular-nums">
                {place.lease_rent_amount
                  ? `${formatMoneyWithCode(place.lease_rent_amount, place.lease_currency)}${
                      place.lease_term_months
                        ? ` for ${place.lease_term_months} months`
                        : " for the term"
                    }${place.lease_rent_cadence ? ` · billed ${cadenceLabel(place.lease_rent_cadence).toLowerCase()}` : ""}`
                  : "Not set"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--vms-ink-muted)]">Deposit</dt>
              <dd className="mt-1 font-medium tabular-nums">
                {place.lease_deposit_amount
                  ? formatMoneyWithCode(
                      place.lease_deposit_amount,
                      place.lease_currency,
                    )
                  : "None configured"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--vms-ink-muted)]">
                Notice period
              </dt>
              <dd className="mt-1 font-medium">
                {place.lease_notice_days} days
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--vms-ink-muted)]">
                Default term
              </dt>
              <dd className="mt-1 font-medium">
                {place.lease_term_months
                  ? `${place.lease_term_months} months`
                  : "Set on each agreement"}
              </dd>
            </div>
          </dl>
          <p className="text-xs leading-5 text-[var(--vms-ink-muted)]">
            These are the default terms for new offers. Each agreement has its
            own dates, documents and charge plan; billing starts only after the
            Party accepts and the Site confirms it.
          </p>
        </>
      ) : null}

      {canListLeases ? (
        <div className="border-t border-[var(--vms-line)] pt-4">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold">
              {useCase === "mixed_use"
                ? titleCase(activityLabel)
                : `${titleCase(activityLabel)} & offers`}
            </h3>
            {registerHref ? (
              <Link
                href={registerHref}
                className="inline-flex min-h-9 items-center text-sm font-semibold text-[var(--vms-action)] underline-offset-2 hover:underline"
              >
                Open register
              </Link>
            ) : null}
          </div>
          {query.isPending ? (
            <p role="status" className="text-sm text-[var(--vms-ink-muted)]">
              Loading agreements…
            </p>
          ) : query.isError ? (
            <div role="alert" className="space-y-2">
              <p className="text-sm text-[var(--vms-danger)]">
                Could not load agreements for this {placeNoun}.
              </p>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void query.refetch()}
              >
                Retry agreements
              </Button>
            </div>
          ) : leases.length ? (
            <ul className="divide-y divide-[var(--vms-line)]">
              {leases.map((lease) => {
                const content = (
                  <>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">
                        {lease.party_name ||
                          lease.reference ||
                          "Lease agreement"}
                      </span>
                      <span className="mt-0.5 block text-xs text-[var(--vms-ink-muted)]">
                        {leaseTermLabel(lease, siteTimezone)}
                        {lease.rent_amount
                          ? ` · ${formatMoneyWithCode(lease.rent_amount, lease.currency)} for the term${lease.rent_cadence ? ` · billed ${cadenceLabel(lease.rent_cadence).toLowerCase()}` : ""}`
                          : ""}
                      </span>
                      {lease.status === "pending_signature" ? (
                        <span className="mt-1 block text-xs text-[var(--vms-ink-muted)]">
                          {lease.accepted_at
                            ? `Party accepted ${formatDate(lease.accepted_at, siteTimezone)} · awaiting Site confirmation`
                            : "Offer sent · awaiting Party acceptance"}
                        </span>
                      ) : null}
                    </span>
                    <StatusBadge tone={leaseStatusTone(lease.status)}>
                      {leaseStatusLabel(lease.status)}
                    </StatusBadge>
                  </>
                );
                const className =
                  "flex min-h-11 items-start justify-between gap-3 rounded-[var(--vms-radius-control)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]";
                return (
                  <li key={lease.id} className="py-3 first:pt-0 last:pb-0">
                    {registerHref ? (
                      <Link
                        href={`${registerHref}?lease=${encodeURIComponent(lease.id)}`}
                        className={`${className} group hover:underline`}
                      >
                        {content}
                      </Link>
                    ) : (
                      <div className={className}>{content}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-[var(--vms-ink-muted)]">
              No {activityLabel} or lease offers are recorded for this{" "}
              {placeNoun}.
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
