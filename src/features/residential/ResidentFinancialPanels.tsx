import Link from "next/link";
import { FileText, WalletCards } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { Lease } from "@/features/leases/api";
import { formatDate } from "@/lib/datetime";
import { formatMoneyWithCode } from "@/lib/currency";
import { humanize } from "@/lib/strings";
import { attachmentUrl } from "@/features/files/api";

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
        <DataTable
          data={items}
          tableLabel="Resident charge responsibilities"
          searchPlaceholder="Search charges and balances"
          pageSize={10}
          enableCardView={false}
          availableFilters={[
            {
              field: "open_schedule_count",
              label: "Open schedules",
              type: "select",
              options: [
                ...new Set(
                  items.map((item) => String(item.open_schedule_count ?? 0)),
                ),
              ].map((value) => ({ value, label: value })),
            },
          ]}
          columns={
            [
              {
                key: "charge",
                header: "Charge",
                sortable: true,
                accessor: (item) => item.charge_definition.name,
              },
              {
                key: "open_schedule_count",
                header: "Open schedules",
                sortable: true,
                accessor: (item) => item.open_schedule_count ?? "—",
              },
              {
                key: "next_due_date",
                header: "Next due",
                sortable: true,
                accessor: (item) =>
                  item.next_due_date ? formatDate(item.next_due_date) : "—",
              },
              {
                key: "outstanding_amount",
                header: "Outstanding",
                sortable: true,
                className: "text-right",
                accessor: (item) => (
                  <span className="font-semibold tabular-nums">
                    {formatMoneyWithCode(
                      item.outstanding_amount,
                      item.charge_definition.currency,
                    )}
                  </span>
                ),
              },
            ] satisfies Column<(typeof items)[number]>[]
          }
        />
      ) : (
        <EmptyPanel>
          No current charge assignments list this resident as responsible.
        </EmptyPanel>
      )}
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
        Agreements are matched to this exact resident Party and Place. An
        eligible assignment on a configured leaseable Place creates an offer;
        it appears here before and after activation.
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
        <DataTable
          data={items}
          tableLabel="Resident leases and agreements"
          searchPlaceholder="Search type, reference, place or status"
          pageSize={10}
          enableCardView={false}
          availableFilters={[
            {
              field: "status",
              label: "Status",
              type: "select",
              options: [...new Set(items.map((lease) => lease.status))].map(
                (value) => ({ value, label: humanize(value) }),
              ),
            },
          ]}
          columns={
            [
              {
                key: "kind",
                header: "Agreement",
                sortable: true,
                accessor: (lease) => (
                  <div>
                    <Link
                      className="font-semibold text-[var(--vms-action)] hover:underline"
                      href={`/admin/residential/leases?lease=${encodeURIComponent(lease.id)}`}
                    >
                      {humanize(lease.kind)}
                      {lease.reference ? ` · ${lease.reference}` : ""}
                    </Link>
                    {lease.renewed_from_id ? (
                      <p className="mt-0.5 text-xs text-[var(--vms-ink-muted)]">
                        Renewal term
                      </p>
                    ) : null}
                    {lease.renewal_lease_status ? (
                      <p className="mt-0.5 text-xs text-[var(--vms-ink-muted)]">
                        Successor offer: {humanize(lease.renewal_lease_status)}
                      </p>
                    ) : null}
                  </div>
                ),
              },
              {
                key: "place_name",
                header: "Place",
                sortable: true,
                accessor: (lease) => lease.place_name || "Assigned place",
              },
              {
                key: "status",
                header: "Status",
                sortable: true,
                accessor: (lease) => (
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
                ),
              },
              {
                key: "starts_at",
                header: "Term",
                sortable: true,
                accessor: (lease) => (
                  <>
                    {formatDate(lease.starts_at, timezone)} –{" "}
                    {lease.ends_at
                      ? formatDate(lease.ends_at, timezone)
                      : "Open-ended"}
                  </>
                ),
              },
              {
                key: "rent_amount",
                header: "Rent",
                sortable: true,
                accessor: (lease) =>
                  lease.rent_amount
                    ? `${formatMoneyWithCode(lease.rent_amount, lease.currency)}${lease.rent_cadence ? ` / ${humanize(lease.rent_cadence)}` : ""}`
                    : "Not recorded",
              },
              {
                key: "documents",
                header: "Documents",
                accessor: (lease) =>
                  lease.documents?.length ? (
                    <div className="space-y-1">
                      {lease.documents.map((document) => (
                        <a
                          key={document.id}
                          href={attachmentUrl(document.url) ?? undefined}
                          target="_blank"
                          rel="noreferrer"
                          className="block max-w-48 truncate text-sm font-medium text-[var(--vms-action)] underline-offset-2 hover:underline"
                        >
                          {document.title}
                        </a>
                      ))}
                    </div>
                  ) : (
                    <span className="text-[var(--vms-ink-muted)]">—</span>
                  ),
              },
            ] satisfies Column<Lease>[]
          }
        />
      ) : (
        <EmptyPanel>
          No lease is linked to this exact Party and Place. Check that the lease
          names this resident and unit, that the Place is configured as
          leaseable, and that your role has lease access.
        </EmptyPanel>
      )}
    </InfoCard>
  );
}
