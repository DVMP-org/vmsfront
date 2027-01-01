"use client";

import type { FormEvent } from "react";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { FormDrawer } from "@/components/ui/form/FormDrawer";
import { FormErrorSummary } from "@/components/ui/form/FormErrorSummary";
import { FormSection } from "@/components/ui/form/FormSection";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import { formatMoneyWithCode } from "@/lib/currency";
import { useUnsavedChanges } from "@/hooks/use-unsaved-changes";
import { chargesApi, type Definition } from "./api";
import {
  isoFromDateInput,
  recurrenceLabel,
  recurrenceLabels,
  todayInputValue,
} from "./chargeWorkspaceUtils";

export function NewDefinition({
  open,
  siteId,
  onClose,
  onCreated,
}: {
  open: boolean;
  siteId?: string;
  onClose: () => void;
  onCreated: (definition: Definition) => void;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("NGN");
  const [recurrence, setRecurrence] = useState("one_time");
  const [startDate, setStartDate] = useState(todayInputValue);
  const [endDate, setEndDate] = useState("");
  const [isFlexible, setIsFlexible] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const isDirty =
    !!name ||
    !!description ||
    !!amount ||
    currency !== "NGN" ||
    recurrence !== "one_time" ||
    isFlexible ||
    !!endDate;
  const canLeave = useUnsavedChanges(isDirty);
  const mutation = useMutation({
    mutationFn: () =>
      chargesApi.create({
        site_id: siteId!,
        name: name.trim(),
        description: description.trim() || null,
        amount,
        currency,
        recurrence,
        start_date: isoFromDateInput(startDate),
        end_date: isoFromDateInput(endDate),
        is_flexible: isFlexible,
      }),
    onSuccess: onCreated,
  });
  const FIELD_IDS = {
    name: "charge-name",
    description: "charge-description",
    amount: "charge-amount",
    currency: "charge-currency",
    recurrence: "charge-recurrence",
    start_date: "charge-start-date",
    end_date: "charge-end-date",
  } as const;
  const requestError = mutation.isError
    ? parseApiError(mutation.error)
    : null;
  const mappedRequestErrors = requestError
    ? mapApiFieldErrors(requestError.fieldErrors, FIELD_IDS)
    : { errors: {}, hasUnmappedErrors: false };
  const fieldErrors = { ...mappedRequestErrors.errors, ...errors };
  const requestErrorAlert =
    requestError &&
    (mappedRequestErrors.hasUnmappedErrors ||
      !Object.keys(mappedRequestErrors.errors).length)
      ? requestError.message
      : null;

  function clearFieldError(fieldId: string) {
    setErrors((current) => {
      if (!current[fieldId]) return current;
      const next = { ...current };
      delete next[fieldId];
      return next;
    });
    setFormError(null);
    if (mutation.isError) mutation.reset();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!name.trim()) nextErrors["charge-name"] = "Enter a charge name.";
    if (!amount || !Number.isFinite(Number(amount)) || Number(amount) <= 0) {
      nextErrors["charge-amount"] = "Enter an amount greater than zero.";
    }
    if (!/^[A-Z]{3}$/.test(currency)) {
      nextErrors["charge-currency"] = "Use a three-letter currency code.";
    }
    if (!endDate) {
      nextErrors["charge-end-date"] =
        "The amount is the total for the tenure, so say when the tenure ends.";
    }
    if (startDate && endDate && endDate < startDate) {
      nextErrors["charge-end-date"] = "End date must be after the start date.";
    }
    setFormError(!siteId ? "Select a Site first." : null);
    setErrors(nextErrors);
    if (!Object.keys(nextErrors).length && siteId) mutation.mutate();
  }

  function closeDrawer() {
    if (canLeave()) onClose();
  }

  return (
    <FormDrawer
      isOpen={open}
      onClose={closeDrawer}
      title="Create a charge"
      description="Define the reusable amount and recurrence. Assign it to Places or a Place group after creation."
      onSubmit={submit}
      submitLabel="Create charge"
      isSubmitting={mutation.isPending}
      footerNote={
        amount
          ? `${formatMoneyWithCode(amount, currency)} total · ${recurrenceLabel(recurrence)}`
          : "Set the full-term total, billing cadence and date range."
      }
      error={formError ?? requestErrorAlert}
      size="lg"
    >
      <div className="space-y-6">
        <FormErrorSummary errors={fieldErrors} />
        <fieldset className="space-y-4" disabled={mutation.isPending}>
          <FormSection
            title="Charge details"
            description="Name this reusable charge and explain what it covers."
          >
            <Field
              id="charge-name"
              label="Name"
              description="A short name operators will recognise."
              error={fieldErrors["charge-name"]}
              required
            >
              {(control) => (
                <input
                  {...control}
                  maxLength={255}
                  value={name}
                  onChange={(event) => {
                    setName(event.target.value);
                    clearFieldError("charge-name");
                  }}
                  placeholder="Monthly service charge"
                  className={fieldControlClassName}
                />
              )}
            </Field>
            <Field
              id="charge-description"
              label="Description"
              description="Optional context shown on the definition."
              error={fieldErrors["charge-description"]}
            >
              {(control) => (
                <textarea
                  {...control}
                  maxLength={500}
                  rows={3}
                  value={description}
                  onChange={(event) => {
                    setDescription(event.target.value);
                    clearFieldError("charge-description");
                  }}
                  placeholder="What this charge covers"
                  className={fieldControlClassName}
                />
              )}
            </Field>
          </FormSection>
          <FormSection
            title="Amount and cadence"
            description="Enter the full amount once. The cadence divides it across the billing term."
          >
            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_7rem]">
              <Field
                id="charge-amount"
                label="Total for the tenure"
                description="The amount due across the whole term."
                error={fieldErrors["charge-amount"]}
                required
              >
                {(control) => (
                  <input
                    {...control}
                    type="number"
                    inputMode="decimal"
                    min="0.01"
                    step="0.01"
                    value={amount}
                    onChange={(event) => {
                      setAmount(event.target.value);
                      clearFieldError("charge-amount");
                    }}
                    placeholder="25000.00"
                    className={fieldControlClassName}
                  />
                )}
              </Field>
              <Field
                id="charge-currency"
                label="Currency"
                error={fieldErrors["charge-currency"]}
                required
              >
                {(control) => (
                  <input
                    {...control}
                    inputMode="text"
                    autoCapitalize="characters"
                    pattern="[A-Z]{3}"
                    minLength={3}
                    maxLength={3}
                    value={currency}
                    onChange={(event) => {
                      setCurrency(event.target.value.toUpperCase());
                      clearFieldError("charge-currency");
                    }}
                    className={fieldControlClassName}
                  />
                )}
              </Field>
            </div>
            <Field
              id="charge-recurrence"
              label="Recurrence"
              required
              error={fieldErrors["charge-recurrence"]}
            >
              {(control) => (
                <select
                  {...control}
                  value={recurrence}
                  onChange={(event) => {
                    setRecurrence(event.target.value);
                    clearFieldError("charge-recurrence");
                  }}
                  className={fieldControlClassName}
                >
                  {Object.entries(recurrenceLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          </FormSection>
          <FormSection
            title="Billing window"
            description="Choose the dates that bound schedule generation."
          >
            <Field
              id="charge-start-date"
              label="Tenure starts"
              description="First day a schedule may fall on."
              required
              error={fieldErrors["charge-start-date"]}
            >
              {(control) => (
                <input
                  {...control}
                  type="date"
                  value={startDate}
                  onChange={(event) => {
                    setStartDate(event.target.value);
                    clearFieldError("charge-start-date");
                    clearFieldError("charge-end-date");
                  }}
                  className={fieldControlClassName}
                />
              )}
            </Field>
            <Field
              id="charge-end-date"
              label="Tenure ends"
              description="Required: the total is split up to this date."
              error={fieldErrors["charge-end-date"]}
              required
            >
              {(control) => (
                <input
                  {...control}
                  type="date"
                  value={endDate}
                  min={startDate || undefined}
                  onChange={(event) => {
                    setEndDate(event.target.value);
                    clearFieldError("charge-end-date");
                  }}
                  className={fieldControlClassName}
                />
              )}
            </Field>
            <label className="flex items-start gap-3 rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] p-3">
              <input
                type="checkbox"
                checked={isFlexible}
                onChange={(event) => setIsFlexible(event.target.checked)}
                className="mt-0.5 h-4 w-4"
              />
              <span className="min-w-0 text-sm">
                <span className="block font-medium">Flexible frequency</span>
                <span className="mt-0.5 block text-xs leading-5 text-[var(--vms-ink-muted)]">
                  Let the payer acknowledge the same or a longer cycle than the
                  recurrence above.
                </span>
              </span>
            </label>
          </FormSection>
        </fieldset>
      </div>
    </FormDrawer>
  );
}
