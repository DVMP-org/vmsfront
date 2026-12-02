"use client";

import { Field, fieldControlClassName } from "@/components/ui/form/Field";

const supportedDomains = new Set(["residential", "commercial", "mixed_use"]);

export function PlaceLeaseOfferFields({
  useCase,
  leaseable,
  rentAmount,
  currency,
  cadence,
  depositAmount,
  noticeDays,
  termMonths,
  onLeaseableChange,
  onRentAmountChange,
  onCurrencyChange,
  onCadenceChange,
  onDepositAmountChange,
  onNoticeDaysChange,
  onTermMonthsChange,
}: {
  useCase?: string | null;
  leaseable: boolean;
  rentAmount: string;
  currency: string;
  cadence: string;
  depositAmount: string;
  noticeDays: string;
  termMonths: string;
  onLeaseableChange: (value: boolean) => void;
  onRentAmountChange: (value: string) => void;
  onCurrencyChange: (value: string) => void;
  onCadenceChange: (value: string) => void;
  onDepositAmountChange: (value: string) => void;
  onNoticeDaysChange: (value: string) => void;
  onTermMonthsChange: (value: string) => void;
}) {
  if (!useCase || !supportedDomains.has(useCase)) return null;

  return (
    <section className="space-y-3 rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] p-4">
      <div>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold text-[var(--vms-ink)]">
          <input
            type="checkbox"
            checked={leaseable}
            onChange={(event) => onLeaseableChange(event.target.checked)}
            className="size-4 rounded border-[var(--vms-line-strong)] accent-[var(--vms-ink)]"
          />
          This Place can be leased
        </label>
        <p className="pl-7 text-xs leading-5 text-[var(--vms-ink-muted)]">
          Set the offer terms residents or commercial tenants will review when
          joining this Place. Contract dates are set on each lease.
        </p>
      </div>
      {leaseable ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="place-lease-rent" label="Rent amount" required>
            {(control) => (
              <input
                {...control}
                className={fieldControlClassName}
                type="number"
                min="0.01"
                step="0.01"
                inputMode="decimal"
                value={rentAmount}
                onChange={(event) => onRentAmountChange(event.target.value)}
                required
              />
            )}
          </Field>
          <Field id="place-lease-currency" label="Currency" required>
            {(control) => (
              <input
                {...control}
                className={fieldControlClassName}
                maxLength={3}
                value={currency}
                onChange={(event) => onCurrencyChange(event.target.value.toUpperCase())}
                required
              />
            )}
          </Field>
          <Field id="place-lease-cadence" label="Rent cadence" required>
            {(control) => (
              <select
                {...control}
                className={fieldControlClassName}
                value={cadence}
                onChange={(event) => onCadenceChange(event.target.value)}
                required
              >
                <option value="">Choose cadence</option>
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly</option>
                <option value="biannual">Every 6 months</option>
                <option value="yearly">Yearly</option>
              </select>
            )}
          </Field>
          <Field id="place-lease-deposit" label="Deposit amount">
            {(control) => (
              <input
                {...control}
                className={fieldControlClassName}
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={depositAmount}
                onChange={(event) => onDepositAmountChange(event.target.value)}
              />
            )}
          </Field>
          <Field id="place-lease-notice" label="Notice period (days)" required>
            {(control) => (
              <input
                {...control}
                className={fieldControlClassName}
                type="number"
                min="0"
                max="365"
                step="1"
                inputMode="numeric"
                value={noticeDays}
                onChange={(event) => onNoticeDaysChange(event.target.value)}
                required
              />
            )}
          </Field>
          <Field
            id="place-lease-term"
            label="Default term (months)"
            description="Optional. The actual contract dates are confirmed for each lease."
          >
            {(control) => (
              <input
                {...control}
                className={fieldControlClassName}
                type="number"
                min="1"
                max="600"
                step="1"
                inputMode="numeric"
                value={termMonths}
                onChange={(event) => onTermMonthsChange(event.target.value)}
              />
            )}
          </Field>
        </div>
      ) : null}
    </section>
  );
}
