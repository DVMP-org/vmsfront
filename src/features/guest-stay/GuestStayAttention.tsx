"use client";

import { AlertTriangle, Clock3 } from "lucide-react";
import { FormEvent, useState } from "react";

import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import {
  formatDateTime,
  fromZonedDateTimeInputValue,
  relativeTime,
  toDateTimeInputValue,
  toZonedDateTimeInputValue,
} from "@/lib/datetime";
import type { Stay } from "@/features/hospitality/contracts";
import { parseApiError } from "@/lib/error-utils";
import { useRequestGuestStayExtension } from "./queries";

const DEPARTURE_WARNING_MS = 24 * 60 * 60 * 1000;

export function GuestStayAttention({
  stays,
  now,
  siteTimezone,
}: {
  stays: Stay[];
  now: number;
  siteTimezone?: string | null;
}) {
  const departures = stays
    .filter(
      (stay) =>
        (stay.status === "checked_in" || stay.status === "reserved") &&
        (stay.is_overstay ||
          new Date(stay.planned_check_out).getTime() <= now ||
          new Date(stay.planned_check_out).getTime() <=
            now + DEPARTURE_WARNING_MS),
    )
    .sort(
      (left, right) =>
        new Date(left.planned_check_out).getTime() -
        new Date(right.planned_check_out).getTime(),
    );

  if (!departures.length) return null;
  const hasOverstay = departures.some(
    (stay) =>
      stay.is_overstay || new Date(stay.planned_check_out).getTime() <= now,
  );

  return (
    <section
      aria-labelledby="guest-attention-title"
      className={`overflow-hidden rounded-[var(--vms-radius-surface)] border ${
        hasOverstay
          ? "border-[color-mix(in_srgb,var(--vms-danger)_35%,white)] bg-[var(--vms-danger-subtle)]"
          : "border-[color-mix(in_srgb,var(--vms-warning)_35%,white)] bg-[var(--vms-warning-subtle)]"
      }`}
    >
      <div
        className={`border-b px-4 py-3 sm:px-5 ${
          hasOverstay
            ? "border-[color-mix(in_srgb,var(--vms-danger)_25%,white)]"
            : "border-[color-mix(in_srgb,var(--vms-warning)_25%,white)]"
        }`}
      >
        <h2
          id="guest-attention-title"
          className="flex items-center gap-2 text-sm font-semibold text-[var(--vms-ink)]"
        >
          <AlertTriangle
            aria-hidden
            className={`h-4 w-4 ${hasOverstay ? "text-[var(--vms-danger)]" : "text-[var(--vms-warning)]"}`}
          />
          Stay departure
        </h2>
      </div>
      <ul
        className={`divide-y ${
          hasOverstay
            ? "divide-[color-mix(in_srgb,var(--vms-danger)_25%,white)]"
            : "divide-[color-mix(in_srgb,var(--vms-warning)_25%,white)]"
        }`}
      >
        {departures.map((stay) => (
          <DepartureItem
            key={stay.id}
            stay={stay}
            now={now}
            siteTimezone={siteTimezone}
          />
        ))}
      </ul>
    </section>
  );
}

function DepartureItem({
  stay,
  now,
  siteTimezone,
}: {
  stay: Stay;
  now: number;
  siteTimezone?: string | null;
}) {
  const checkout = new Date(stay.planned_check_out).getTime();
  const overdue = stay.is_overstay || checkout <= now;
  const extension = stay.extension_request;
  const [editing, setEditing] = useState(false);
  const [requestedDeparture, setRequestedDeparture] = useState("");
  const [dateError, setDateError] = useState("");
  const [formError, setFormError] = useState("");
  const request = useRequestGuestStayExtension(stay.id);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!siteTimezone) {
      setDateError(
        "The hotel's time zone is unavailable. Reload this page or contact reception.",
      );
      return;
    }
    let requested: Date;
    try {
      requested = fromZonedDateTimeInputValue(requestedDeparture, siteTimezone);
    } catch (error) {
      setDateError(
        error instanceof Error
          ? error.message
          : "Enter a valid hotel departure time.",
      );
      return;
    }
    setDateError("");
    setFormError("");
    try {
      await request.mutateAsync({
        requested_check_out: requested.toISOString(),
      });
      setEditing(false);
    } catch (cause) {
      const parsed = parseApiError(cause);
      const message =
        parsed.fieldErrors.requested_check_out ??
        parsed.fieldErrors.requested_departure;
      if (message) {
        setDateError(message);
      } else {
        setFormError(parsed.message);
      }
    }
  };

  return (
    <li className="px-4 py-4 sm:px-5">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-sm font-semibold text-[var(--vms-ink)]">
            {overdue ? "Access expired" : "Your stay ends soon"}
          </p>
          <p className="mt-1 text-sm leading-6 text-[var(--vms-ink-muted)]">
            {overdue ? (
              stay.status === "checked_in" ? (
                <>
                  Your hotel access ended at the planned departure time of{" "}
                  <strong className="font-semibold text-[var(--vms-ink)]">
                    {formatDateTime(stay.planned_check_out, siteTimezone)}
                  </strong>
                  . You can remain on this dashboard and request an extension
                  from hotel staff.
                </>
              ) : (
                <>
                  Your confirmed hotel stay's access window ended at{" "}
                  {formatDateTime(stay.planned_check_out, siteTimezone)}.
                  Check-in is no longer available until hotel staff updates your
                  stay dates.
                </>
              )
            ) : (
              <>
                Your hotel departure is {relativeTime(stay.planned_check_out)} (
                {formatDateTime(stay.planned_check_out, siteTimezone)}). Request
                an extension here or complete hotel check-out at reception.
              </>
            )}
          </p>
        </div>
        {extension?.status === "pending" ? (
          <span className="inline-flex min-h-9 items-center gap-2 rounded-full border border-[var(--vms-line-strong)] bg-[var(--vms-surface)] px-3 text-xs font-semibold text-[var(--vms-ink)]">
            <Clock3 aria-hidden className="h-3.5 w-3.5" />
            Extension awaiting review
          </span>
        ) : (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setDateError("");
              setFormError("");
              const defaultDeparture = new Date(
                Math.max(checkout + 24 * 60 * 60 * 1000, now + 60 * 60 * 1000),
              );
              setRequestedDeparture(
                siteTimezone
                  ? toZonedDateTimeInputValue(defaultDeparture, siteTimezone)
                  : toDateTimeInputValue(defaultDeparture),
              );
              setEditing((value) => !value);
            }}
          >
            Request extension
          </Button>
        )}
      </div>

      {extension?.status === "approved" ? (
        <p className="mt-3 text-sm font-medium text-[var(--vms-success)]">
          Your extension was approved. New departure:{" "}
          {formatDateTime(extension.requested_check_out, siteTimezone)}.
        </p>
      ) : extension?.status === "declined" ? (
        <p className="mt-3 text-sm text-[var(--vms-ink-muted)]">
          Your last extension request was declined. Contact hotel reception for
          help.
        </p>
      ) : null}

      {editing && extension?.status !== "pending" ? (
        <form
          onSubmit={submit}
          className="mt-4 grid gap-3 rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end"
        >
          <Field
            id="guest-stay-requested-departure"
            label="Requested new hotel departure"
            description={
              siteTimezone
                ? `Times use the hotel's time zone (${siteTimezone}). Hotel staff will confirm room availability before approving.`
                : "The hotel's time zone is unavailable. Reload this page or contact reception."
            }
            error={dateError || undefined}
          >
            {(control) => (
              <input
                {...control}
                required
                type="datetime-local"
                min={
                  siteTimezone
                    ? toZonedDateTimeInputValue(
                        new Date(now + 60_000),
                        siteTimezone,
                      )
                    : toDateTimeInputValue(new Date(now + 60_000))
                }
                value={requestedDeparture}
                onChange={(event) => setRequestedDeparture(event.target.value)}
                disabled={!siteTimezone || request.isPending}
                className={fieldControlClassName}
              />
            )}
          </Field>
          <div className="flex gap-2">
            <Button
              type="submit"
              size="sm"
              isLoading={request.isPending}
              disabled={!requestedDeparture}
            >
              Send request
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setEditing(false);
                setDateError("");
                setFormError("");
              }}
            >
              Cancel
            </Button>
          </div>
          {formError ? (
            <div className="sm:col-span-2">
              <InlineAlert
                tone="danger"
                title="Extension could not be requested"
              >
                {formError}
              </InlineAlert>
            </div>
          ) : null}
        </form>
      ) : null}
    </li>
  );
}
