"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarClock,
  CreditCard,
  ExternalLink,
  ReceiptText,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { parseApiError } from "@/lib/error-utils";
import { formatCalendarDate } from "@/lib/datetime";
import { formatMoneyWithCode } from "@/lib/currency";
import { CurrentCharge, myChargesApi } from "./api";

export function MyCharges({
  placeId,
  placeName,
}: {
  placeId: string;
  placeName: string;
}) {
  const queryClient = useQueryClient();
  const charges = useQuery({
    queryKey: ["current-charges", placeId],
    queryFn: myChargesApi.list,
    retry: false,
  });
  const pay = useMutation({
    mutationFn: (scheduleId: string) => myChargesApi.pay(scheduleId),
    onSuccess: async (checkout) => {
      await queryClient.invalidateQueries({
        queryKey: ["current-charges", placeId],
      });
      window.location.assign(checkout.authorization_url);
    },
  });
  const items = (charges.data || []).filter(
    (charge) => charge.target_place.id === placeId,
  );
  const balancesByCurrency = new Map<string, number>();
  for (const charge of items) {
    const currency = charge.currency.toUpperCase();
    balancesByCurrency.set(
      currency,
      (balancesByCurrency.get(currency) ?? 0) + Number(charge.balance || 0),
    );
  }
  const outstanding = [...balancesByCurrency]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([currency, balance]) => formatMoneyWithCode(balance, currency));

  if (charges.isPending && !charges.data) {
    return (
      <section className="mt-4 rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-5">
        <p role="status" className="text-sm text-[var(--vms-ink-muted)]">
          Loading charges…
        </p>
      </section>
    );
  }

  if (charges.isError && !charges.data) {
    return (
      <section
        role="alert"
        className="mt-4 rounded-[var(--vms-radius-surface)] border border-[var(--vms-danger)] bg-[var(--vms-danger-subtle)] p-5 text-sm text-[var(--vms-danger)]"
      >
        <p>Charges could not be loaded.</p>
        <p className="mt-1">{parseApiError(charges.error).message}</p>
        <Button
          variant="outline"
          size="sm"
          className="mt-3"
          onClick={() => void charges.refetch()}
          isLoading={charges.isFetching}
        >
          Retry charges
        </Button>
      </section>
    );
  }

  return (
    <section className="mt-4 overflow-hidden rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)]">
      {charges.isError ? (
        <div className="p-4 pb-0">
          <InlineAlert
            tone="warning"
            title="Charges may be out of date"
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => void charges.refetch()}
                isLoading={charges.isFetching}
              >
                Retry
              </Button>
            }
          >
            The latest refresh failed. Your previously loaded charges remain
            visible.
          </InlineAlert>
        </div>
      ) : null}
      <header className="flex flex-col gap-3 border-b border-[var(--vms-line)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--vms-ink-muted)]">
            Personal charges
          </p>
          <h2 className="mt-1 text-lg font-semibold">
            Charges for {placeName}
          </h2>
        </div>
        <div className="rounded-lg bg-[var(--vms-surface-subtle)] px-3 py-2 text-right">
          <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--vms-ink-muted)]">
            Outstanding
          </p>
          <div className="mt-0.5 text-lg font-semibold tabular-nums">
            {outstanding.length
              ? outstanding.map((amount) => (
                  <span key={amount} className="block">
                    {amount}
                  </span>
                ))
              : "—"}
          </div>
        </div>
      </header>
      {items.length ? (
        <ul className="divide-y divide-[var(--vms-line)]">
          {items.map((charge) => (
            <ChargeRow
              key={charge.id}
              charge={charge}
              paying={pay.isPending && pay.variables === charge.id}
              onPay={() => pay.mutate(charge.id)}
            />
          ))}
        </ul>
      ) : (
        <div className="px-5 py-8 text-center">
          <ReceiptText className="mx-auto h-7 w-7 text-[var(--vms-ink-muted)]" />
          <h3 className="mt-3 text-sm font-semibold">No charges due</h3>
          <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
            Charges assigned to you for this property will appear here.
          </p>
        </div>
      )}
      {pay.isError ? (
        <p
          role="alert"
          className="border-t border-[var(--vms-danger)] bg-[var(--vms-danger-subtle)] px-5 py-3 text-xs text-[var(--vms-danger)]"
        >
          {parseApiError(pay.error).message}
        </p>
      ) : null}
    </section>
  );
}

function ChargeRow({
  charge,
  paying,
  onPay,
}: {
  charge: CurrentCharge;
  paying: boolean;
  onPay: () => void;
}) {
  const balance = Number(charge.balance || 0);
  const payable = charge.status === "scheduled" && balance > 0;
  return (
    <li className="grid gap-3 px-5 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <div className="flex min-w-0 items-start gap-3">
        <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[var(--vms-surface-subtle)] text-[var(--vms-action)]">
          <ReceiptText className="h-4 w-4" />
        </span>
        <span className="min-w-0">
          <strong className="block truncate text-sm">
            {charge.charge_definition.name}
          </strong>
          <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--vms-ink-muted)]">
            <span className="inline-flex items-center gap-1">
              <CalendarClock className="h-3.5 w-3.5" />
              Due {formatCalendarDate(charge.due_date)}
            </span>
            <span className="capitalize">
              {charge.charge_definition.recurrence.replaceAll("_", " ")}
            </span>
          </span>
        </span>
      </div>
      <div className="flex items-center justify-between gap-4 sm:justify-end">
        <span className="text-right">
          <strong className="block text-sm tabular-nums">
            {formatMoneyWithCode(balance, charge.currency)}
          </strong>
          <Badge
            className="mt-1"
            variant={
              charge.status === "paid"
                ? "success"
                : charge.status === "void"
                  ? "danger"
                  : "neutral"
            }
          >
            {charge.status}
          </Badge>
        </span>
        {payable ? (
          <Button isLoading={paying} onClick={onPay} className="min-h-11">
            {paying ? "Opening…" : "Pay balance"}
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </Button>
        ) : (
          <Badge variant="success" className="min-h-8 px-3">
            <CreditCard className="h-4 w-4" aria-hidden="true" />
            Settled
          </Badge>
        )}
      </div>
    </li>
  );
}
