"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { Drawer } from "@/components/ui/Drawer";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import { formatMoneyWithCode } from "@/lib/currency";
import { formatCalendarDate } from "@/lib/datetime";
import { chargesApi, type Schedule } from "./api";
import { MoneyFact } from "./ChargeWorkspacePrimitives";

export function BulkWaiverDrawer({
  open,
  schedules,
  skippedCount,
  onClose,
  onChanged,
}: {
  open: boolean;
  schedules: Schedule[];
  skippedCount: number;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const [reason, setReason] = useState("");
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const mutation = useMutation({
    mutationFn: () =>
      chargesApi.waiveSchedules({
        schedule_ids: schedules.map((schedule) => schedule.id),
        reason: reason.trim(),
      }),
    onSuccess: async () => {
      setReason("");
      setLocalErrors({});
      setFormError(null);
      await onChanged();
      onClose();
    },
  });
  const requestError = mutation.isError
    ? parseApiError(mutation.error)
    : null;
  const mappedRequestErrors = requestError
    ? mapApiFieldErrors(requestError.fieldErrors, {
        reason: "bulk-waiver-reason",
      })
    : { errors: {}, hasUnmappedErrors: false };
  const fieldErrors = { ...mappedRequestErrors.errors, ...localErrors };
  const requestErrorAlert =
    requestError &&
    (mappedRequestErrors.hasUnmappedErrors ||
      !Object.keys(mappedRequestErrors.errors).length)
      ? requestError.message
      : null;
  const alert = formError ?? requestErrorAlert;
  const close = () => {
    setReason("");
    setLocalErrors({});
    setFormError(null);
    mutation.reset();
    onClose();
  };
  const currency = schedules[0]?.currency ?? "NGN";
  const total = schedules.reduce(
    (sum, schedule) => sum + Number(schedule.balance),
    0,
  );

  return (
    <Drawer
      isOpen={open}
      onClose={close}
      title="Waive selected schedules"
      description="Each schedule in this run is reduced to a zero balance with its own append-only waiver. Payments and the original billed amounts stay unchanged."
    >
      <div className="mt-5 space-y-5">
        {schedules.length ? (
          <>
            {skippedCount > 0 ? (
              <InlineAlert tone="warning" title="Some selections are left out">
                {skippedCount === 1
                  ? "1 selected schedule is already settled, void or not on this page, so it stays untouched."
                  : `${skippedCount} selected schedules are already settled, void or not on this page, so they stay untouched.`}
              </InlineAlert>
            ) : null}
            <ul className="divide-y divide-[var(--vms-line)] rounded-[var(--vms-radius-control)] border border-[var(--vms-line)]">
              {schedules.map((schedule) => (
                <li
                  key={schedule.id}
                  className="flex items-center justify-between gap-3 px-3 py-2 text-sm"
                >
                  <time dateTime={schedule.due_date}>
                    {formatCalendarDate(schedule.due_date)}
                  </time>
                  <span className="font-semibold tabular-nums">
                    {formatMoneyWithCode(schedule.balance, schedule.currency)}
                  </span>
                </li>
              ))}
            </ul>
            <p className="flex items-center justify-between text-sm">
              <span className="text-[var(--vms-ink-muted)]">
                Total to waive
              </span>
              <span className="font-semibold tabular-nums">
                {formatMoneyWithCode(total, currency)}
              </span>
            </p>
            {alert ? (
              <InlineAlert tone="danger" title="Bulk waiver failed">
                {alert}
              </InlineAlert>
            ) : null}
            <form
              className="space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                if (mutation.isError) mutation.reset();
                setFormError(null);
                if (!reason.trim()) {
                  setLocalErrors({
                    "bulk-waiver-reason": "Enter a reason for the waiver.",
                  });
                  return;
                }
                setLocalErrors({});
                mutation.mutate();
              }}
            >
              <Field
                id="bulk-waiver-reason"
                label="Reason"
                required
                error={fieldErrors["bulk-waiver-reason"]}
                description="Shared by every waiver recorded in this run."
              >
                {(control) => (
                  <textarea
                    {...control}
                    value={reason}
                    onChange={(event) => {
                      setReason(event.target.value);
                      setLocalErrors((current) => {
                        if (!current["bulk-waiver-reason"]) return current;
                        const next = { ...current };
                        delete next["bulk-waiver-reason"];
                        return next;
                      });
                      if (mutation.isError) mutation.reset();
                    }}
                    maxLength={500}
                    rows={3}
                    className={fieldControlClassName}
                    required
                  />
                )}
              </Field>
              <Button
                type="submit"
                disabled={!reason.trim() || mutation.isPending}
                className="min-h-11 w-full"
              >
                {mutation.isPending
                  ? "Recording…"
                  : `Waive ${schedules.length} schedule${
                      schedules.length === 1 ? "" : "s"
                    }`}
              </Button>
            </form>
          </>
        ) : (
          <>
            <InlineAlert tone="warning" title="Nothing to waive">
              Only unpaid schedules with a remaining balance can be waived.
              Select at least one of those.
            </InlineAlert>
            <Button
              variant="secondary"
              onClick={close}
              className="min-h-11 w-full"
            >
              Close
            </Button>
          </>
        )}
      </div>
    </Drawer>
  );
}

export function ScheduleWaiverDrawer({
  schedule,
  canUpdate,
  onClose,
  onChanged,
}: {
  schedule: Schedule | null;
  canUpdate: boolean;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [reversalReasons, setReversalReasons] = useState<
    Record<string, string>
  >({});
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: (input: { amount: string; reason: string }) =>
      chargesApi.waiveSchedule(schedule!.id, input),
    onSuccess: async () => {
      setAmount("");
      setReason("");
      setLocalErrors({});
      setFormError(null);
      await onChanged();
      await queryClient.invalidateQueries({ queryKey: ["charge-register"] });
      onClose();
    },
  });
  const reverseMutation = useMutation({
    mutationFn: ({
      adjustmentId,
      reason: reversalReason,
    }: {
      adjustmentId: string;
      reason: string;
    }) =>
      chargesApi.reverseScheduleWaiver(schedule!.id, adjustmentId, {
        reason: reversalReason,
      }),
    onSuccess: async () => {
      setFormError(null);
      await onChanged();
      await queryClient.invalidateQueries({ queryKey: ["charge-register"] });
      onClose();
    },
  });
  const waiverRequestError = mutation.isError
    ? parseApiError(mutation.error)
    : null;
  const mappedWaiverErrors = waiverRequestError
    ? mapApiFieldErrors(waiverRequestError.fieldErrors, {
        amount: "schedule-waiver-amount",
        reason: "schedule-waiver-reason",
      })
    : { errors: {}, hasUnmappedErrors: false };
  const reversalRequestError = reverseMutation.isError
    ? parseApiError(reverseMutation.error)
    : null;
  const reversalReasonFieldId = reverseMutation.variables?.adjustmentId
    ? `reversal-reason-${reverseMutation.variables.adjustmentId}`
    : "";
  const mappedReversalErrors = reversalRequestError
    ? mapApiFieldErrors(
        reversalRequestError.fieldErrors,
        reversalReasonFieldId ? { reason: reversalReasonFieldId } : {},
      )
    : { errors: {}, hasUnmappedErrors: false };
  const fieldErrors = {
    ...mappedWaiverErrors.errors,
    ...mappedReversalErrors.errors,
    ...localErrors,
  };
  const requestErrorAlert =
    (waiverRequestError &&
    (mappedWaiverErrors.hasUnmappedErrors ||
      !Object.keys(mappedWaiverErrors.errors).length)
      ? waiverRequestError.message
      : null) ??
    (reversalRequestError &&
    (mappedReversalErrors.hasUnmappedErrors ||
      !Object.keys(mappedReversalErrors.errors).length)
      ? reversalRequestError.message
      : null);
  const alert = formError ?? requestErrorAlert;
  const reversedIds = new Set(
    schedule?.adjustments
      .filter((adjustment) => adjustment.kind === "reversal")
      .map((adjustment) => adjustment.reverses_adjustment_id)
      .filter((id): id is string => Boolean(id)),
  );

  return (
    <Drawer
      isOpen={!!schedule}
      onClose={onClose}
      title="Schedule adjustments"
      description="Record a full or partial waiver with a reason. Payments and the original billed amount remain unchanged."
    >
      {schedule ? (
        <div className="mt-5 space-y-5">
          <dl className="grid grid-cols-2 gap-3 rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-[var(--vms-surface-muted)] p-3 text-sm">
            <MoneyFact
              label="Billed"
              amount={schedule.amount}
              currency={schedule.currency}
            />
            <MoneyFact
              label="Paid"
              amount={schedule.amount_paid}
              currency={schedule.currency}
            />
            <MoneyFact
              label="Net waived"
              amount={schedule.waived_amount}
              currency={schedule.currency}
            />
            <MoneyFact
              label="Remaining"
              amount={schedule.balance}
              currency={schedule.currency}
            />
          </dl>

          {alert ? (
            <InlineAlert tone="danger" title="Adjustment failed">
              {alert}
            </InlineAlert>
          ) : null}

          <section
            aria-labelledby="schedule-adjustment-history"
            className="space-y-3"
          >
            <h3
              id="schedule-adjustment-history"
              className="text-sm font-semibold"
            >
              Adjustment history
            </h3>
            {schedule.adjustments.length ? (
              <ol className="space-y-3">
                {schedule.adjustments.map((adjustment) => (
                  <li
                    key={adjustment.id}
                    className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] p-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium">
                          {adjustment.kind === "waiver"
                            ? "Waiver"
                            : "Waiver reversal"}
                        </p>
                        <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
                          {adjustment.reason}
                        </p>
                        <time
                          className="mt-1 block text-xs text-[var(--vms-ink-muted)]"
                          dateTime={adjustment.created_at}
                        >
                          {formatCalendarDate(adjustment.created_at)}
                        </time>
                      </div>
                      <span className="whitespace-nowrap text-sm font-semibold tabular-nums">
                        {adjustment.kind === "reversal" ? "+" : "−"}
                        {formatMoneyWithCode(
                          adjustment.amount,
                          schedule.currency,
                        )}
                      </span>
                    </div>
                    {canUpdate &&
                    adjustment.kind === "waiver" &&
                    !reversedIds.has(adjustment.id) ? (
                      <div className="mt-3 space-y-2 border-t border-[var(--vms-line)] pt-3">
                        <Field
                          id={`reversal-reason-${adjustment.id}`}
                          label="Reason for reversal"
                          error={fieldErrors[`reversal-reason-${adjustment.id}`]}
                        >
                          {(control) => (
                            <input
                              {...control}
                              value={reversalReasons[adjustment.id] ?? ""}
                              onChange={(event) => {
                                setReversalReasons((current) => ({
                                  ...current,
                                  [adjustment.id]: event.target.value,
                                }));
                                setLocalErrors((current) => {
                                  const fieldId = `reversal-reason-${adjustment.id}`;
                                  if (!current[fieldId]) return current;
                                  const next = { ...current };
                                  delete next[fieldId];
                                  return next;
                                });
                                if (reverseMutation.isError)
                                  reverseMutation.reset();
                              }}
                              maxLength={500}
                              className={fieldControlClassName}
                              placeholder="Explain why the waiver is being reversed"
                            />
                          )}
                        </Field>
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={
                            !reversalReasons[adjustment.id]?.trim() ||
                            reverseMutation.isPending
                          }
                          onClick={() =>
                            reverseMutation.mutate({
                              adjustmentId: adjustment.id,
                              reason: reversalReasons[adjustment.id].trim(),
                            })
                          }
                        >
                          {reverseMutation.isPending
                            ? "Reversing…"
                            : "Reverse waiver"}
                        </Button>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="rounded-[var(--vms-radius-control)] border border-dashed border-[var(--vms-line-strong)] p-3 text-sm text-[var(--vms-ink-muted)]">
                No adjustments have been recorded.
              </p>
            )}
          </section>

          {canUpdate &&
          schedule.status === "scheduled" &&
          Number(schedule.balance) > 0 ? (
            <form
              className="space-y-4 border-t border-[var(--vms-line)] pt-4"
              onSubmit={(event) => {
                event.preventDefault();
                if (mutation.isError) mutation.reset();
                setFormError(null);
                const nextErrors: Record<string, string> = {};
                const numericAmount = Number(amount);
                if (
                  !Number.isFinite(numericAmount) ||
                  numericAmount <= 0 ||
                  numericAmount > Number(schedule.balance)
                ) {
                  nextErrors["schedule-waiver-amount"] =
                    "Enter an amount greater than zero and no more than the remaining balance.";
                }
                if (!reason.trim()) {
                  nextErrors["schedule-waiver-reason"] =
                    "Enter a reason for the waiver.";
                }
                setLocalErrors(nextErrors);
                if (Object.keys(nextErrors).length) return;
                mutation.mutate({
                  amount: numericAmount.toFixed(2),
                  reason: reason.trim(),
                });
              }}
            >
              <h3 className="text-sm font-semibold">Record a waiver</h3>
              <Field
                id="schedule-waiver-amount"
                label="Amount"
                required
                error={fieldErrors["schedule-waiver-amount"]}
              >
                {(control) => (
                  <input
                    {...control}
                    type="number"
                    inputMode="decimal"
                    min="0.01"
                    max={schedule.balance}
                    step="0.01"
                    value={amount}
                    onChange={(event) => {
                      setAmount(event.target.value);
                      setLocalErrors((current) => {
                        if (!current["schedule-waiver-amount"]) return current;
                        const next = { ...current };
                        delete next["schedule-waiver-amount"];
                        return next;
                      });
                      if (mutation.isError) mutation.reset();
                    }}
                    className={fieldControlClassName}
                    required
                  />
                )}
              </Field>
              <Field
                id="schedule-waiver-reason"
                label="Reason"
                required
                error={fieldErrors["schedule-waiver-reason"]}
              >
                {(control) => (
                  <textarea
                    {...control}
                    value={reason}
                    onChange={(event) => {
                      setReason(event.target.value);
                      setLocalErrors((current) => {
                        if (!current["schedule-waiver-reason"]) return current;
                        const next = { ...current };
                        delete next["schedule-waiver-reason"];
                        return next;
                      });
                      if (mutation.isError) mutation.reset();
                    }}
                    maxLength={500}
                    rows={3}
                    className={fieldControlClassName}
                    required
                  />
                )}
              </Field>
              <Button
                type="submit"
                disabled={mutation.isPending}
                className="min-h-11 w-full"
              >
                {mutation.isPending ? "Recording…" : "Record waiver"}
              </Button>
            </form>
          ) : null}
        </div>
      ) : null}
    </Drawer>
  );
}
