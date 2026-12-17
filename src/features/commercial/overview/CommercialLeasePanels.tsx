import {
  PanelState,
  SeeAllLink,
} from "@/features/dashboard/DashboardPrimitives";
import { expiryBuckets, type LeaseAttention } from "../lib";
import {
  EmptyRow,
  PanelSkeleton,
  ReportPanel,
} from "./CommercialPanelPrimitives";

type OccupancyRow = {
  label: string;
  occupied: number;
  total: number;
  standalone: boolean;
};

export function OccupancyPanel({
  rows,
  complete,
  isPending,
  isError,
  onRetry,
}: {
  rows: OccupancyRow[];
  complete: boolean;
  isPending: boolean;
  isError: boolean;
  onRetry: () => void;
}) {
  return (
    <ReportPanel
      title="Occupancy by building"
      description="Occupied spaces against everything currently lettable."
      action={
        <SeeAllLink href="/admin/commercial/inventory">Inventory</SeeAllLink>
      }
      bodyClassName="p-4 sm:p-5"
    >
      {isPending ? (
        <PanelSkeleton rows={3} />
      ) : isError ? (
        <PanelState
          compact
          kind="error"
          title="Occupancy is unavailable"
          description="Space or tenancy data could not be loaded."
          onRetry={onRetry}
        />
      ) : rows.length ? (
        <div>
          {!complete ? (
            <p
              role="status"
              className="mb-3 text-xs leading-5 text-[var(--vms-ink-muted)]"
            >
              Active relationships are paginated. Occupied counts below are
              lower bounds; full rates are unavailable.
            </p>
          ) : null}
          <ul className="space-y-3">
            {rows.map((row) => {
              const rate = row.total ? (row.occupied / row.total) * 100 : 0;
              return (
                <li key={row.label}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="truncate font-medium">
                      {row.label}
                      {row.standalone ? (
                        <span className="ml-1.5 text-xs font-normal text-[var(--vms-ink-muted)]">
                          standalone
                        </span>
                      ) : null}
                    </span>
                    <span className="shrink-0 tabular-nums text-[var(--vms-ink-muted)]">
                      {complete ? row.occupied : `≥${row.occupied}`}/{row.total}
                      {complete ? ` · ${Math.round(rate)}%` : ""}
                    </span>
                  </div>
                  {complete ? (
                    <div
                      className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--vms-surface-subtle)]"
                      role="img"
                      aria-label={`${row.label}: ${Math.round(rate)}% occupied`}
                    >
                      <span
                        className="block h-full rounded-full bg-[var(--vms-action)]"
                        style={{ width: `${Math.max(rate, 2)}%` }}
                      />
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <EmptyRow
          message="No lettable spaces yet. Add inventory to see occupancy."
          href="/admin/commercial/inventory"
          label="Add spaces"
        />
      )}
    </ReportPanel>
  );
}

export function LeaseExpiryPanel({
  leases,
  complete,
  isPending,
  isError,
  errorMessage,
  onRetry,
}: {
  leases: LeaseAttention[];
  complete: boolean;
  isPending: boolean;
  isError: boolean;
  errorMessage: string;
  onRetry: () => void;
}) {
  const buckets = expiryBuckets(leases);
  return (
    <ReportPanel
      title="Lease expiry"
      description="Where tenancy needs a decision next."
      action={<SeeAllLink href="/admin/commercial/tenants">Parties</SeeAllLink>}
      bodyClassName="p-4 sm:p-5"
    >
      {isPending ? (
        <PanelSkeleton rows={4} />
      ) : isError ? (
        <PanelState
          compact
          kind="error"
          title="Lease expiry is unavailable"
          description={errorMessage}
          onRetry={onRetry}
        />
      ) : (
        <div>
          {!complete ? (
            <p
              role="status"
              className="mb-3 text-xs leading-5 text-[var(--vms-ink-muted)]"
            >
              Counts below are lower bounds from the loaded active
              relationships.
            </p>
          ) : null}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {buckets.map((bucket) => (
              <div
                key={bucket.key}
                className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] p-3"
              >
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--vms-ink-muted)]">
                  {bucket.label}
                </p>
                <p
                  className={
                    bucket.danger && bucket.count > 0
                      ? "mt-1 text-2xl font-semibold tabular-nums text-[var(--vms-danger)]"
                      : "mt-1 text-2xl font-semibold tabular-nums"
                  }
                >
                  {complete ? bucket.count : `≥${bucket.count}`}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </ReportPanel>
  );
}
