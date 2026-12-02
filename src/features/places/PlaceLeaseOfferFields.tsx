"use client";

import { useState } from "react";
import { FileText } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { SiteMediaPicker } from "@/features/media/SiteMediaPicker";
import type { SiteMedia } from "@/features/media/types";

const supportedDomains = new Set(["residential", "commercial", "mixed_use"]);

export function PlaceLeaseOfferFields({
  siteId,
  documentIds,
  folderIds,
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
  onDocumentIdsChange,
  onFolderIdsChange,
}: {
  siteId?: string | null;
  documentIds: string[];
  folderIds: string[];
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
  onDocumentIdsChange: (value: string[]) => void;
  onFolderIdsChange: (value: string[]) => void;
}) {
  const [documentPickerOpen, setDocumentPickerOpen] = useState(false);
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
          <div className="sm:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] p-3">
              <div className="flex min-w-0 items-start gap-3">
                <FileText
                  aria-hidden
                  className="mt-0.5 size-4 shrink-0 text-[var(--vms-ink-muted)]"
                />
                <div>
                  <p className="text-sm font-medium">Offer documents</p>
                  <p className="mt-0.5 text-xs text-[var(--vms-ink-muted)]">
                    {documentIds.length || folderIds.length
                      ? `${documentIds.length} file${documentIds.length === 1 ? "" : "s"} and ${folderIds.length} folder${folderIds.length === 1 ? "" : "s"} will be included with each offer.`
                      : "Choose agreements or reference documents to include with each offer."}
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!siteId}
                onClick={() => setDocumentPickerOpen(true)}
              >
                Choose documents
              </Button>
            </div>
          </div>
        </div>
      ) : null}
      {siteId ? (
        <SiteMediaPicker
          isOpen={documentPickerOpen}
          onClose={() => setDocumentPickerOpen(false)}
          siteId={siteId}
          kind="documents"
          selectedIds={documentIds}
          selectedFolderIds={folderIds}
          onFolderSelectionChange={onFolderIdsChange}
          isItemSelected={(item: SiteMedia) =>
            item.document_id !== null && documentIds.includes(item.document_id)
          }
          onToggleItem={(item, selected) => {
            if (!item.document_id) return;
            onDocumentIdsChange(
              selected
                ? [...new Set([...documentIds, item.document_id])]
                : documentIds.filter((id) => id !== item.document_id),
            );
          }}
        />
      ) : null}
    </section>
  );
}
