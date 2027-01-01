"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Input } from "@/components/ui/Input";
import { useWorkspaceContext } from "@/features/context/use-workspace-context";
import {
  fromZonedDateTimeInputValue,
  toZonedDateTimeInputValue,
} from "@/lib/datetime";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import type { BookingDetailDto, BookingUpdateInput } from "../api-types";
import { useUpdateBooking } from "../queries";

const RESCHEDULABLE = new Set(["requested", "pending_payment", "confirmed"]);

/**
 * Correcting a booking instead of cancelling and re-taking it.
 *
 * Only what changed is sent, so an edit to the phone number cannot quietly
 * overwrite dates somebody else moved a minute ago. Dates are offered only while
 * the arrangement has not started: once a guest is in the room the stay owns
 * them, and the server refuses the change rather than moving a room under
 * somebody's feet.
 */
export function BookingEditForm({
  booking,
  onDone,
  onCancel,
}: {
  booking: BookingDetailDto;
  onDone?: () => void;
  onCancel?: () => void;
}) {
  const update = useUpdateBooking(booking.id);
  const context = useWorkspaceContext();
  const siteTimezone = context.data?.site_timezone ?? null;
  const canMove = RESCHEDULABLE.has(booking.status);

  const [name, setName] = useState(booking.requester_name);
  const [email, setEmail] = useState(booking.requester_email ?? "");
  const [phone, setPhone] = useState(booking.requester_phone ?? "");
  const [guestCount, setGuestCount] = useState(String(booking.guest_count));
  const [purpose, setPurpose] = useState(booking.purpose ?? "");
  const [notes, setNotes] = useState("");
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  function clearFieldError(field: string) {
    setFieldErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  useEffect(() => {
    if (!siteTimezone) return;
    setCheckIn(toZonedDateTimeInputValue(booking.check_in_at, siteTimezone));
    setCheckOut(toZonedDateTimeInputValue(booking.check_out_at, siteTimezone));
  }, [booking.id, booking.check_in_at, booking.check_out_at, siteTimezone]);

  async function submit() {
    setError(null);
    setFieldErrors({});
    const changes: BookingUpdateInput = {};
    if (name.trim() !== booking.requester_name)
      changes.requester_name = name.trim();
    if (email.trim() !== (booking.requester_email ?? "")) {
      changes.requester_email = email.trim();
    }
    if (phone.trim() !== (booking.requester_phone ?? "")) {
      changes.requester_phone = phone.trim();
    }
    if (Number(guestCount) !== booking.guest_count) {
      changes.guest_count = Number(guestCount);
    }
    if (purpose.trim() !== (booking.purpose ?? ""))
      changes.purpose = purpose.trim();
    if (notes.trim()) changes.notes = notes.trim();
    if (canMove) {
      if (siteTimezone && checkIn && checkOut) {
        let start: Date;
        try {
          const originalCheckIn = toZonedDateTimeInputValue(
            booking.check_in_at,
            siteTimezone,
          );
          start =
            checkIn === originalCheckIn
              ? new Date(booking.check_in_at)
              : fromZonedDateTimeInputValue(checkIn, siteTimezone);
        } catch (cause) {
          setFieldErrors({
            "edit-booking-check-in":
              cause instanceof Error
                ? cause.message
                : "Enter a valid hotel arrival time.",
          });
          return;
        }
        let end: Date;
        try {
          const originalCheckOut = toZonedDateTimeInputValue(
            booking.check_out_at,
            siteTimezone,
          );
          end =
            checkOut === originalCheckOut
              ? new Date(booking.check_out_at)
              : fromZonedDateTimeInputValue(checkOut, siteTimezone);
        } catch (cause) {
          setFieldErrors({
            "edit-booking-check-out":
              cause instanceof Error
                ? cause.message
                : "Enter a valid hotel departure time.",
          });
          return;
        }
        if (end <= start) {
          setFieldErrors({
            "edit-booking-check-out":
              "Hotel departure must be after arrival.",
          });
          return;
        }
        if (
          start.toISOString() !== new Date(booking.check_in_at).toISOString()
        ) {
          changes.check_in_at = start.toISOString();
        }
        if (
          end.toISOString() !== new Date(booking.check_out_at).toISOString()
        ) {
          changes.check_out_at = end.toISOString();
        }
      }
    }

    if (Object.keys(changes).length === 0) {
      onCancel?.();
      return;
    }

    try {
      await update.mutateAsync(changes);
      onDone?.();
    } catch (cause) {
      const parsed = parseApiError(cause);
      const mapped = mapApiFieldErrors(parsed.fieldErrors, {
        requester_name: "edit-booking-name",
        requester_email: "edit-booking-email",
        requester_phone: "edit-booking-phone",
        guest_count: "edit-booking-guests",
        purpose: "edit-booking-purpose",
        notes: "edit-booking-note",
        check_in_at: "edit-booking-check-in",
        check_out_at: "edit-booking-check-out",
      });
      setFieldErrors(mapped.errors);
      setError(
        mapped.hasUnmappedErrors || !Object.keys(mapped.errors).length
          ? parsed.message
          : null,
      );
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <label
            htmlFor="edit-booking-name"
            className="text-xs font-medium text-[var(--vms-ink)]"
          >
            Guest name
          </label>
          <Input
            id="edit-booking-name"
            value={name}
            error={fieldErrors["edit-booking-name"]}
            onChange={(event) => {
              setName(event.target.value);
              clearFieldError("edit-booking-name");
            }}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label
            htmlFor="edit-booking-guests"
            className="text-xs font-medium text-[var(--vms-ink)]"
          >
            Guests
          </label>
          <Input
            id="edit-booking-guests"
            inputMode="numeric"
            value={guestCount}
            error={fieldErrors["edit-booking-guests"]}
            onChange={(event) => {
              setGuestCount(event.target.value);
              clearFieldError("edit-booking-guests");
            }}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label
            htmlFor="edit-booking-email"
            className="text-xs font-medium text-[var(--vms-ink)]"
          >
            Email
          </label>
          <Input
            id="edit-booking-email"
            type="email"
            value={email}
            error={fieldErrors["edit-booking-email"]}
            onChange={(event) => {
              setEmail(event.target.value);
              clearFieldError("edit-booking-email");
            }}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label
            htmlFor="edit-booking-phone"
            className="text-xs font-medium text-[var(--vms-ink)]"
          >
            Phone
          </label>
          <Input
            id="edit-booking-phone"
            value={phone}
            error={fieldErrors["edit-booking-phone"]}
            onChange={(event) => {
              setPhone(event.target.value);
              clearFieldError("edit-booking-phone");
            }}
          />
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <label
          htmlFor="edit-booking-purpose"
          className="text-xs font-medium text-[var(--vms-ink)]"
        >
          Purpose <span className="font-normal">(optional)</span>
        </label>
        <Input
          id="edit-booking-purpose"
          value={purpose}
          error={fieldErrors["edit-booking-purpose"]}
          onChange={(event) => {
            setPurpose(event.target.value);
            clearFieldError("edit-booking-purpose");
          }}
        />
      </div>

      {canMove ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <label
              htmlFor="edit-booking-check-in"
              className="text-xs font-medium text-[var(--vms-ink)]"
            >
              Hotel arrival
            </label>
            <Input
              id="edit-booking-check-in"
              type="datetime-local"
              value={checkIn}
              error={fieldErrors["edit-booking-check-in"]}
              disabled={!siteTimezone || context.isPending}
              onChange={(event) => {
                setCheckIn(event.target.value);
                clearFieldError("edit-booking-check-in");
              }}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label
              htmlFor="edit-booking-check-out"
              className="text-xs font-medium text-[var(--vms-ink)]"
            >
              Hotel departure
            </label>
            <Input
              id="edit-booking-check-out"
              type="datetime-local"
              value={checkOut}
              error={fieldErrors["edit-booking-check-out"]}
              disabled={!siteTimezone || context.isPending}
              onChange={(event) => {
                setCheckOut(event.target.value);
                clearFieldError("edit-booking-check-out");
              }}
            />
          </div>
          <p className="text-[11px] text-[var(--vms-ink-muted)] sm:col-span-2">
            Moving the dates moves the room hold with them, and is refused if
            the room is taken for the new nights.
          </p>
          <div className="text-[11px] text-[var(--vms-ink-muted)] sm:col-span-2">
            {siteTimezone ? (
              <>
                Times use the Site time zone:{" "}
                <span className="font-medium">{siteTimezone}</span>.
              </>
            ) : (
              <span role="status">
                Site time zone unavailable. Booking dates are disabled.
                {context.error ? " " : null}
                {context.error ? (
                  <button
                    type="button"
                    className="font-medium text-[var(--vms-ink)] underline underline-offset-2"
                    onClick={() => void context.refetch()}
                  >
                    Retry
                  </button>
                ) : null}
              </span>
            )}
          </div>
        </div>
      ) : (
        <p className="rounded-lg border border-[var(--vms-line)] px-3 py-2 text-xs text-[var(--vms-ink-muted)]">
          This stay has started, so its dates belong to the stay and cannot be
          changed here. Guest details can still be corrected.
        </p>
      )}

      <div className="flex flex-col gap-1">
        <label
          htmlFor="edit-booking-note"
          className="text-xs font-medium text-[var(--vms-ink)]"
        >
          Note <span className="font-normal">(optional)</span>
        </label>
        <Input
          id="edit-booking-note"
          value={notes}
          error={fieldErrors["edit-booking-note"]}
          onChange={(event) => {
            setNotes(event.target.value);
            clearFieldError("edit-booking-note");
          }}
          placeholder="Added to the booking's notes"
        />
      </div>

      {error ? (
        <InlineAlert
          tone="danger"
          title="Booking could not be updated"
          onDismiss={() => setError(null)}
        >
          {error}
        </InlineAlert>
      ) : null}

      <div className="flex items-center justify-end gap-2">
        {onCancel ? (
          <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
            Back
          </Button>
        ) : null}
        <Button
          type="button"
          size="sm"
          isLoading={update.isPending}
          onClick={() => void submit()}
        >
          Save changes
        </Button>
      </div>
    </div>
  );
}
