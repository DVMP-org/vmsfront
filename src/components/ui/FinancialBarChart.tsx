import { formatMoney } from "@/lib/currency";

export interface FinancialBarPoint {
  label: string;
  currency: string;
  primary: number;
  secondary?: number;
}

/**
 * Lightweight financial chart for display summaries of canonical records
 * supplied by the owning feature.
 */
export function FinancialBarChart({
  title,
  description,
  points,
  primaryLabel,
  secondaryLabel,
}: {
  title: string;
  description: string;
  points: FinancialBarPoint[];
  primaryLabel: string;
  secondaryLabel?: string;
}) {
  const maximum = Math.max(
    0,
    ...points.flatMap((point) => [point.primary, point.secondary ?? 0]),
  );

  return (
    <figure className="rounded-lg border border-[var(--vms-line)] bg-[var(--vms-surface)] p-3 sm:p-4">
      <figcaption className="mb-3">
        <h3 className="text-sm font-semibold text-[var(--vms-ink)]">{title}</h3>
        <p className="mt-0.5 text-xs leading-5 text-[var(--vms-ink-muted)]">
          {description}
        </p>
      </figcaption>

      {points.length && maximum > 0 ? (
        <>
          <ul className="space-y-3" aria-label={`${title} chart`}>
            {points.map((point, index) => (
              <li
                key={`${point.label}-${point.currency}-${index}`}
                className="grid grid-cols-[minmax(5.5rem,7rem)_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5"
              >
                <span className="truncate text-xs text-[var(--vms-ink-muted)]">
                  {point.label}
                </span>
                <div className="min-w-0 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <div
                      className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-[var(--vms-surface-subtle)]"
                      role="img"
                      aria-label={`${primaryLabel}: ${formatMoney(point.primary, point.currency)}`}
                    >
                      <div
                        className="h-full rounded-full bg-[var(--vms-data-primary)] transition-[width] duration-200 motion-reduce:transition-none"
                        style={{ width: `${(point.primary / maximum) * 100}%` }}
                      />
                    </div>
                    <span className="w-[7.5rem] shrink-0 text-right text-xs tabular-nums text-[var(--vms-ink)]">
                      {formatMoney(point.primary, point.currency)}
                    </span>
                  </div>
                  {secondaryLabel ? (
                    <div className="flex items-center gap-2">
                      <div
                        className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-[var(--vms-surface-subtle)]"
                        role="img"
                        aria-label={`${secondaryLabel}: ${formatMoney(point.secondary ?? 0, point.currency)}`}
                      >
                        <div
                          className="h-full rounded-full bg-[var(--vms-data-secondary)] transition-[width] duration-200 motion-reduce:transition-none"
                          style={{
                            width: `${((point.secondary ?? 0) / maximum) * 100}%`,
                          }}
                        />
                      </div>
                      <span className="w-[7.5rem] shrink-0 text-right text-xs tabular-nums text-[var(--vms-ink-muted)]">
                        {formatMoney(point.secondary ?? 0, point.currency)}
                      </span>
                    </div>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-[var(--vms-line)] pt-2 text-xs text-[var(--vms-ink-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden
                className="size-2 rounded-full bg-[var(--vms-data-primary)]"
              />
              {primaryLabel}
            </span>
            {secondaryLabel ? (
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden
                  className="size-2 rounded-full bg-[var(--vms-data-secondary)]"
                />
                {secondaryLabel}
              </span>
            ) : null}
          </div>
        </>
      ) : (
        <p className="rounded-md bg-[var(--vms-surface-subtle)] px-3 py-2 text-xs text-[var(--vms-ink-muted)]">
          No chartable amounts in the selected records.
        </p>
      )}
    </figure>
  );
}
