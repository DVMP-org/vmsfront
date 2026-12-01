import Link from "next/link";
import { FileText, WalletCards } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { Lease } from "@/features/leases/api";
import { formatDate } from "@/lib/datetime";
import { formatMoneyWithCode } from "@/lib/currency";
import { humanize } from "@/lib/strings";

import { EmptyPanel, InfoCard } from "./ResidentProfilePanels";

export function ResidentCharges({
  items,
  allowed,
  isLoading,
  isError,
  onRetry,
}: {
  items: Array<{
    id: string;
    charge_definition: { name: string; currency: string };
    outstanding_amount: string;
    next_due_date?: string | null;
    open_schedule_count?: number;
  }>;
  allowed: boolean;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}) {
  return (
    <InfoCard
      icon={<WalletCards className="size-4" aria-hidden />}
      title="Charges assigned to this resident"
    >
      <p className="mb-4 text-sm text-[var(--vms-ink-muted)]">
        Balances come from current charge responsibility records for this party
        and place.
      </p>
      {!allowed ? (
        <InlineAlert tone="warning" title="Charge access required">
          Your Site role cannot view charge responsibilities.
        </InlineAlert>
      ) : isLoading ? (
        <p role="status" className="text-sm text-[var(--vms-ink-muted)]">
          Loading charge responsibilities…
        </p>
      ) : isError ? (
        <InlineAlert
          tone="danger"
          title="Resident charges could not be loaded"
          action={
            <Button variant="outline" size="sm" onClick={onRetry}>
              Retry
            </Button>
          }
        />
      ) : items.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] text-left text-sm">
            <thead className="border-b border-[var(--vms-line)] text-xs text-[var(--vms-ink-muted)]">
              <tr>
                <th className="py-2 pr-4 font-semibold">Charge</th>
                <th className="py-2 pr-4 font-semibold">Open schedules</th>
                <th className="py-2 pr-4 font-semibold">Next due</th>
                <th className="py-2 text-right font-semibold">Outstanding</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--vms-line)]">
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="py-3 pr-4 font-medium">
                    {item.charge_definition.name}
                  </td>
                  <td className="py-3 pr-4 tabular-nums">
                    {item.open_schedule_count ?? "—"}
                  </td>
                  <td className="py-3 pr-4">
                    {item.next_due_date ? formatDate(item.next_due_date) : "—"}
                  </td>
                  <td className="py-3 text-right font-semibold tabular-nums">
                    {formatMoneyWithCode(
                      item.outstanding_amount,
                      item.charge_definition.currency,
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyPanel>
          No current charge assignments list this resident as responsible.
        </EmptyPanel>
      )}
      <Link
        href="/admin/residential/finance"
        className="mt-4 inline-flex min-h-10 items-center text-sm font-semibold text-[var(--vms-action)] hover:underline"
      >
        Open residential charges
      </Link>
    </InfoCard>
  );
}

export function ResidentLeases({
  items,
  allowed,
  isLoading,
  isError,
  onRetry,
  timezone,
}: {
  items: Lease[];
  allowed: boolean;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  timezone?: string | null;
}) {
  return (
    <InfoCard
      icon={<FileText className="size-4" aria-hidden />}
      title="Leases for this resident"
    >
      <p className="mb-4 text-sm text-[var(--vms-ink-muted)]">
        Agreements are matched by both resident Party and assigned Place.
      </p>
      {!allowed ? (
        <InlineAlert tone="warning" title="Lease access required">
          Your Site role cannot view lease records.
        </InlineAlert>
      ) : isLoading ? (
        <p role="status" className="text-sm text-[var(--vms-ink-muted)]">
          Loading lease records…
        </p>
      ) : isError ? (
        <InlineAlert
          tone="danger"
          title="Lease records could not be loaded"
          action={
            <Button variant="outline" size="sm" onClick={onRetry}>
              Retry
            </Button>
          }
        />
      ) : items.length ? (
        <div className="space-y-3">
          {items.map((lease) => (
            <article
              key={lease.id}
              className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold">
                  {humanize(lease.kind)}
                  {lease.reference ? ` · ${lease.reference}` : ""}
                </h3>
                <StatusBadge
                  tone={
                    lease.status === "active"
                      ? "success"
                      : lease.status === "expired" ||
                          lease.status === "terminated"
                        ? "neutral"
                        : "warning"
                  }
                >
                  {humanize(lease.status)}
                </StatusBadge>
              </div>
              <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
                {lease.place_name || "Assigned place"} ·{" "}
                {formatDate(lease.starts_at, timezone)} –{" "}
                {lease.ends_at
                  ? formatDate(lease.ends_at, timezone)
                  : "Open-ended"}
              </p>
              <p className="mt-2 text-xs text-[var(--vms-ink-muted)]">
                {lease.signed_at
                  ? `Signed ${formatDate(lease.signed_at, timezone)}`
                  : "No signed date recorded"}
                {lease.rent_amount
                  ? ` · ${formatMoneyWithCode(lease.rent_amount, lease.currency)}${lease.rent_cadence ? ` / ${humanize(lease.rent_cadence)}` : ""}`
                  : ""}
              </p>
            </article>
          ))}
        </div>
      ) : (
        <EmptyPanel>
          No lease record is linked to this resident and place.
        </EmptyPanel>
      )}
      <Link
        href="/admin/residential/leases"
        className="mt-4 inline-flex min-h-10 items-center text-sm font-semibold text-[var(--vms-action)] hover:underline"
      >
        Open leases register
      </Link>
    </InfoCard>
  );
}
