"use client";

import Link from "next/link";
import { ArrowUpRight, CreditCard, ReceiptText, WalletCards } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { formatDateTime } from "@/lib/datetime";
import { formatMoneyWithCode } from "@/lib/currency";
import { humanize } from "@/lib/strings";
import { useHospitalityFolio } from "../queries";

export function GuestFolioSnapshot({
  contextKey,
  stayId,
  siteTimezone,
  canView,
  title = "Current stay activity",
  description = "Charges and payments on the active stay folio.",
}: {
  contextKey: string;
  stayId: string | null;
  siteTimezone?: string | null;
  canView: boolean;
  title?: string;
  description?: string;
}) {
  const folio = useHospitalityFolio(contextKey, stayId, canView);

  return (
    <section
      aria-labelledby="guest-folio-snapshot-title"
      className="rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4"
    >
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[var(--vms-surface-subtle)] text-[var(--vms-ink-muted)]">
          <ReceiptText aria-hidden className="size-4" />
        </span>
        <div>
          <h4 id="guest-folio-snapshot-title" className="text-sm font-semibold text-[var(--vms-ink)]">{title}</h4>
          <p className="mt-0.5 text-xs text-[var(--vms-ink-muted)]">{description}</p>
        </div>
      </div>

      {!stayId ? (
        <p className="mt-4 text-sm text-[var(--vms-ink-muted)]">No active stay, so there is no current spend to show.</p>
      ) : !canView ? (
        <p className="mt-4 text-sm text-[var(--vms-ink-muted)]">A hospitality stay view grant is required to see folio activity.</p>
      ) : folio.isPending ? (
        <p role="status" className="mt-4 text-sm text-[var(--vms-ink-muted)]">Loading current spend…</p>
      ) : folio.isError && !folio.data ? (
        <InlineAlert
          className="mt-4"
          tone="danger"
          title="Folio activity could not load"
          action={<Button size="sm" variant="outline" isLoading={folio.isFetching} onClick={() => void folio.refetch()}>Retry</Button>}
        >
          The guest snapshot is available; try again to load the folio.
        </InlineAlert>
      ) : folio.data ? (
        <>
          {folio.isError ? (
            <InlineAlert className="mt-4" tone="warning" title="Folio refresh failed" action={<Button size="sm" variant="outline" isLoading={folio.isFetching} onClick={() => void folio.refetch()}>Retry</Button>}>
              Showing the last loaded activity.
            </InlineAlert>
          ) : null}
          <dl className="mt-4 grid grid-cols-3 gap-2 border-y border-[var(--vms-line)] py-3 text-sm">
            <MoneyFact icon={<ReceiptText aria-hidden className="size-3.5" />} label="Charges" amount={folio.data.total} currency={folio.data.currency} />
            <MoneyFact icon={<CreditCard aria-hidden className="size-3.5" />} label="Paid" amount={folio.data.paid} currency={folio.data.currency} />
            <MoneyFact icon={<WalletCards aria-hidden className="size-3.5" />} label="Balance" amount={folio.data.balance} currency={folio.data.currency} />
          </dl>
          <div className="mt-3">
            <h5 className="text-xs font-semibold uppercase tracking-wide text-[var(--vms-ink-muted)]">Recent activity</h5>
            {folio.data.lines.length ? (
              <ul className="mt-2 divide-y divide-[var(--vms-line)]">
                {[...folio.data.lines].reverse().slice(0, 5).map((line) => (
                  <li key={line.id} className="flex items-start justify-between gap-3 py-2 text-xs">
                    <span className="min-w-0">
                      <span className="block break-words font-medium text-[var(--vms-ink)]">{line.description}</span>
                      <span className="mt-0.5 block text-[var(--vms-ink-muted)]">{humanize(line.category)} · {formatDateTime(line.created_at, siteTimezone)}</span>
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums text-[var(--vms-ink)]">
                      {line.category === "payment" ? "−" : ""}{formatMoneyWithCode(line.amount, line.currency)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-[var(--vms-ink-muted)]">No charges or payments have been posted yet.</p>
            )}
          </div>
          <Link
            href={`/admin/hospitality/billing/${stayId}`}
            className="mt-3 inline-flex min-h-10 items-center gap-1 text-xs font-semibold text-[var(--vms-action)] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
          >
            View folio <ArrowUpRight aria-hidden className="size-3.5" />
          </Link>
        </>
      ) : null}
    </section>
  );
}

function MoneyFact({ icon, label, amount, currency }: { icon: React.ReactNode; label: string; amount: string; currency: string }) {
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-1 text-[11px] text-[var(--vms-ink-muted)]">{icon}{label}</dt>
      <dd className="mt-1 break-words text-xs font-semibold tabular-nums text-[var(--vms-ink)]">{formatMoneyWithCode(amount, currency)}</dd>
    </div>
  );
}
