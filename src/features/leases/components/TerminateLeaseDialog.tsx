"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { Modal } from "@/components/ui/Modal";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";

import type { Lease } from "../api";
import { useTerminateLease } from "../queries";
import { LabelledSwitch } from "@/components/ui/LabelledSwitch";

function today(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/**
 * Ending a lease stops future billing without erasing what is already owed.
 *
 * Issued schedules are deliberately kept: a tenant who left owing two months
 * still owes them, and the arrears screen is the only place that can collect.
 */
export function TerminateLeaseDialog({
  isOpen,
  onClose,
  siteId,
  lease,
}: {
  isOpen: boolean;
  onClose: () => void;
  siteId?: string | null;
  lease: Lease | null;
}) {
  const [terminatedOn, setTerminatedOn] = useState(today);
  const [reason, setReason] = useState("");
  const [endCharges, setEndCharges] = useState(true);
  const [waivePending, setWaivePending] = useState(false);
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});
  const mutation = useTerminateLease(siteId);
  const requestError = mutation.isError ? parseApiError(mutation.error) : null;
  const mappedRequestErrors = requestError
    ? mapApiFieldErrors(requestError.fieldErrors, {
        terminated_on: "terminate-on",
        reason: "terminate-reason",
      })
    : { errors: {}, hasUnmappedErrors: false };
  const fieldErrors = { ...mappedRequestErrors.errors, ...localErrors };
  const requestErrorAlert =
    requestError &&
    (mappedRequestErrors.hasUnmappedErrors ||
      !Object.keys(mappedRequestErrors.errors).length)
      ? requestError.message
      : null;

  useEffect(() => {
    if (!isOpen) return;
    setTerminatedOn(today());
    setReason("");
    setEndCharges(true);
    setWaivePending(false);
    setLocalErrors({});
    mutation.reset();
    // Reset only when the dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!lease) return null;

  const isDraft =
    lease.status === "draft" || lease.status === "pending_signature";

  function submit() {
    if (mutation.isError) mutation.reset();
    const nextErrors: Record<string, string> = {};
    if (!terminatedOn) {
      nextErrors["terminate-on"] = "Choose the date the lease ends.";
    }
    setLocalErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    mutation.mutate(
      {
        id: lease!.id,
        terminated_on: terminatedOn,
        reason: reason || null,
        end_charges: endCharges,
        waive_pending_charges: waivePending,
      },
      { onSuccess: () => onClose() },
    );
  }

  function clearFieldError(fieldId: string) {
    setLocalErrors((current) => {
      if (!current[fieldId]) return current;
      const next = { ...current };
      delete next[fieldId];
      return next;
    });
    if (mutation.isError) mutation.reset();
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isDraft ? "Cancel this draft lease" : "Terminate this lease"}
      size="md"
      footer={
        <div className="flex items-center justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Keep it
          </Button>
          <Button
            variant="destructive"
            onClick={submit}
            disabled={mutation.isPending}
          >
            {isDraft ? "Cancel draft" : "Terminate lease"}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-[var(--vms-ink-muted)]">
          {isDraft
            ? "Nothing has been billed, so this draft will be marked cancelled."
            : "Charges stop on the date you choose. Anything already invoiced stays outstanding and can still be collected."}
        </p>

        {requestErrorAlert ? (
          <InlineAlert
            tone="danger"
            title={
              isDraft
                ? "Draft could not be cancelled"
                : "Lease could not be terminated"
            }
            onDismiss={() => mutation.reset()}
          >
            {requestErrorAlert}
          </InlineAlert>
        ) : null}

        <Field
          id="terminate-on"
          label="Ends on"
          required
          error={fieldErrors["terminate-on"]}
        >
          {(control) => (
            <input
              {...control}
              type="date"
              className={fieldControlClassName}
              value={terminatedOn}
              onChange={(event) => {
                setTerminatedOn(event.target.value);
                clearFieldError("terminate-on");
              }}
            />
          )}
        </Field>

        <Field
          id="terminate-reason"
          label="Reason"
          error={fieldErrors["terminate-reason"]}
        >
          {(control) => (
            <textarea
              {...control}
              className={fieldControlClassName}
              rows={2}
              value={reason}
              onChange={(event) => {
                setReason(event.target.value);
                clearFieldError("terminate-reason");
              }}
              placeholder="Tenant handed the space back"
            />
          )}
        </Field>

        {!isDraft ? (
          <LabelledSwitch
            id="terminate-end-charges"
            checked={endCharges}
            onChange={setEndCharges}
            label="End the charges this lease created"
            description="On stops billing from the end date but keeps invoices already issued, so outstanding arrears can still be collected. Off leaves the charges running, which only makes sense if the party still owes for the space."
          />
        ) : null}

        {!isDraft && endCharges ? (
          <LabelledSwitch
            id="terminate-waive-pending"
            checked={waivePending}
            onChange={setWaivePending}
            label="Waive the installments still unpaid"
            description="Writes off every unpaid installment of this lease's charges in the same step, using the reason above. Paid history and the billed amounts stay on record."
          />
        ) : null}
      </div>
    </Modal>
  );
}
