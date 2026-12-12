"use client";

import { useState } from "react";
import { FileText } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { SiteMediaPicker } from "@/features/media/SiteMediaPicker";
import type { SiteMedia } from "@/features/media/types";

const supportedDomains = new Set(["residential", "commercial", "mixed_use"]);

export const placeLeaseFieldControlIds: Record<string, string> = {
  leaseable: "place-leaseable",
  lease_rent_amount: "place-lease-rent",
  lease_currency: "place-lease-currency",
  lease_rent_cadence: "place-lease-cadence",
  lease_deposit_amount: "place-lease-deposit",
  lease_notice_days: "place-lease-notice",
  lease_term_months: "place-lease-term",
  lease_document_ids: "place-lease-documents",
  lease_folder_ids: "place-lease-documents",
};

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
  errors,
  onClearErrors,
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
  errors: Record<string, string>;
  onClearErrors: (...controlIds: string[]) => void;
}) {
  const [documentPickerOpen, setDocumentPickerOpen] = useState(false);
  if (!useCase || !supportedDomains.has(useCase)) return null;

  return (
    <section className="space-y-3 rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] p-4">
      <div>
        <label
          htmlFor={placeLeaseFieldControlIds.leaseable}
          className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold text-[var(--vms-ink)]"
        >
          <input
            id={placeLeaseFieldControlIds.leaseable}
            type="checkbox"
            checked={leaseable}
            aria-invalid={
              errors[placeLeaseFieldControlIds.leaseable] ? true : undefined
            }
            aria-describedby={
              errors[placeLeaseFieldControlIds.leaseable]
                ? `${placeLeaseFieldControlIds.leaseable}-error`
                : undefined
            }
            onChange={(event) => {
              onClearErrors(
                placeLeaseFieldControlIds.leaseable,
                placeLeaseFieldControlIds.lease_rent_amount,
                placeLeaseFieldControlIds.lease_rent_cadence,
              );
              onLeaseableChange(event.target.checked);
            }}
            className="size-4 rounded border-[var(--vms-line-strong)] accent-[var(--vms-ink)]"
          />
          This Place can be leased
        </label>
        {errors[placeLeaseFieldControlIds.leaseable] ? (
          <p
            id={`${placeLeaseFieldControlIds.leaseable}-error`}
            role="alert"
            className="text-xs font-medium text-[var(--vms-danger)]"
          >
            {errors[placeLeaseFieldControlIds.leaseable]}
          </p>
        ) : null}
        <p className="pl-7 text-xs leading-5 text-[var(--vms-ink-muted)]">
          Set the offer terms residents or commercial tenants will review when
          joining this Place. Contract dates are set on each lease.
        </p>
      </div>
      {leaseable ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field
            id="place-lease-rent"
            label="Rent for the default term"
            description="The total for the term, not a per-cycle price. The cadence decides how that total is split into payments."
            required
            error={errors[placeLeaseFieldControlIds.lease_rent_amount]}
          >
            {(control) => (
              <input
                {...control}
                className={fieldControlClassName}
                type="number"
                min="0.01"
                step="0.01"
                inputMode="decimal"
                value={rentAmount}
                onChange={(event) => {
                  onClearErrors(placeLeaseFieldControlIds.lease_rent_amount);
                  onRentAmountChange(event.target.value);
                }}
                required
              />
            )}
          </Field>
          <Field
            id="place-lease-currency"
            label="Currency"
            required
            error={errors[placeLeaseFieldControlIds.lease_currency]}
          >
            {(control) => (
              <input
                {...control}
                className={fieldControlClassName}
                maxLength={3}
                value={currency}
                onChange={(event) => {
                  onClearErrors(placeLeaseFieldControlIds.lease_currency);
                  onCurrencyChange(event.target.value.toUpperCase());
                }}
                required
              />
            )}
          </Field>
          <Field
            id="place-lease-cadence"
            label="Billed"
            description="How the term total is paid."
            required
            error={errors[placeLeaseFieldControlIds.lease_rent_cadence]}
          >
            {(control) => (
              <select
                {...control}
                className={fieldControlClassName}
                value={cadence}
                onChange={(event) => {
                  onClearErrors(placeLeaseFieldControlIds.lease_rent_cadence);
                  onCadenceChange(event.target.value);
                }}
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
          <Field
            id="place-lease-deposit"
            label="Deposit amount"
            error={errors[placeLeaseFieldControlIds.lease_deposit_amount]}
          >
            {(control) => (
              <input
                {...control}
                className={fieldControlClassName}
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={depositAmount}
                onChange={(event) => {
                  onClearErrors(placeLeaseFieldControlIds.lease_deposit_amount);
                  onDepositAmountChange(event.target.value);
                }}
              />
            )}
          </Field>
          <Field
            id="place-lease-notice"
            label="Notice period (days)"
            required
            error={errors[placeLeaseFieldControlIds.lease_notice_days]}
          >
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
                onChange={(event) => {
                  onClearErrors(placeLeaseFieldControlIds.lease_notice_days);
                  onNoticeDaysChange(event.target.value);
                }}
                required
              />
            )}
          </Field>
          <Field
            id="place-lease-term"
            label="Default term (months)"
            error={errors[placeLeaseFieldControlIds.lease_term_months]}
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
                onChange={(event) => {
                  onClearErrors(placeLeaseFieldControlIds.lease_term_months);
                  onTermMonthsChange(event.target.value);
                }}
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
                id={placeLeaseFieldControlIds.lease_document_ids}
                type="button"
                variant="outline"
                size="sm"
                disabled={!siteId}
                aria-invalid={
                  errors[placeLeaseFieldControlIds.lease_document_ids]
                    ? true
                    : undefined
                }
                aria-describedby={
                  errors[placeLeaseFieldControlIds.lease_document_ids]
                    ? `${placeLeaseFieldControlIds.lease_document_ids}-error`
                    : undefined
                }
                onClick={() => setDocumentPickerOpen(true)}
              >
                Choose documents
              </Button>
            </div>
            {errors[placeLeaseFieldControlIds.lease_document_ids] ? (
              <p
                id={`${placeLeaseFieldControlIds.lease_document_ids}-error`}
                role="alert"
                className="mt-2 text-xs font-medium text-[var(--vms-danger)]"
              >
                {errors[placeLeaseFieldControlIds.lease_document_ids]}
              </p>
            ) : null}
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
          onFolderSelectionChange={(value) => {
            onClearErrors(placeLeaseFieldControlIds.lease_document_ids);
            onFolderIdsChange(value);
          }}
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
            onClearErrors(placeLeaseFieldControlIds.lease_document_ids);
          }}
        />
      ) : null}
    </section>
  );
}
