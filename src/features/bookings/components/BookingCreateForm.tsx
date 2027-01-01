"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { InlineAlert } from "@/components/ui/InlineAlert";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { useWorkspaceContext } from "@/features/context/use-workspace-context";
import { PanelState } from "@/features/dashboard/DashboardPrimitives";
import { placeRelationshipsApi, placesApi } from "@/features/places/api";
import type { Place } from "@/features/places/api";
import {
  fromZonedDateTimeInputValue,
  toZonedDateTimeInputValue,
} from "@/lib/datetime";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import { advanceCalendarDate } from "../lib";
import { useCreateBooking } from "../queries";
import type { AdminBookingCreateInput } from "../api-types";

/** Which Place kinds a Site domain may book. The server holds the same rule. */
const KINDS_BY_DOMAIN: Record<string, string[]> = {
  residential: ["unit"],
  hospitality: ["room"],
  commercial: ["unit", "space"],
  mixed_use: ["unit", "room", "space"],
};

const HOST_ROLES = ["resident", "owner", "tenant", "household_member"];

function defaultWindow(siteTimezone: string) {
  const today = toZonedDateTimeInputValue(new Date(), siteTimezone).slice(
    0,
    10,
  );
  return {
    checkIn: `${advanceCalendarDate(today, 1)}T09:00`,
    checkOut: `${advanceCalendarDate(today, 3)}T10:00`,
  };
}

/**
 * Taking a booking for a caller or someone at the desk.
 *
 * The Site's domain decides what this form asks for, and the server decides
 * whether it is allowed at all — a commercial Site is refused, and the form says
 * so rather than offering fields that would fail.
 */
export function BookingCreateForm({
  onCreated,
  formId,
  onSubmitStateChange,
  initialKind = "booking",
}: {
  onCreated: () => void;
  formId: string;
  onSubmitStateChange: (state: {
    canSubmit: boolean;
    isSubmitting: boolean;
  }) => void;
  initialKind?: AdminBookingCreateInput["kind"];
}) {
  const context = useWorkspaceContext();
  const siteTimezone = context.data?.site_timezone ?? null;
  const domain = context.data?.effective_use_case ?? null;
  const allowedKinds = domain ? (KINDS_BY_DOMAIN[domain] ?? []) : [];
  const reservable = domain === "hospitality";
  const needsHost = domain === "residential";

  const [source, setSource] =
    useState<AdminBookingCreateInput["source"]>("phone");
  const [kind, setKind] =
    useState<AdminBookingCreateInput["kind"]>(initialKind);
  const [placeId, setPlaceId] = useState("");
  const [hostId, setHostId] = useState("");
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [checkInError, setCheckInError] = useState("");
  const [checkOutError, setCheckOutError] = useState("");
  const [guestCount, setGuestCount] = useState("1");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [purpose, setPurpose] = useState("");
  const create = useCreateBooking();

  useEffect(() => {
    if (!siteTimezone) return;
    const defaults = defaultWindow(siteTimezone);
    setCheckIn((previous) => previous || defaults.checkIn);
    setCheckOut((previous) => previous || defaults.checkOut);
  }, [siteTimezone]);

  const places = useQuery({
    queryKey: ["places", "bookable", domain],
    queryFn: () => placesApi.list({ page: 1, page_size: 100, is_active: true }),
    enabled: Boolean(domain),
  });
  const bookable = (places.data?.items ?? []).filter((place: Place) =>
    allowedKinds.includes(place.kind),
  );

  const relationships = useQuery({
    queryKey: ["place-relationships", placeId],
    queryFn: () =>
      placeRelationshipsApi.list({ place_id: placeId, status: "active" }),
    enabled: needsHost && Boolean(placeId),
  });
  const hosts = (relationships.data?.items ?? []).filter((item) =>
    HOST_ROLES.includes(item.role),
  );

  const reserving = reservable && kind === "reservation";
  const placeMissing = !reserving && !placeId;
  const hostMissing = needsHost && !hostId;
  const canSubmit =
    Boolean(siteTimezone) &&
    !placeMissing &&
    !hostMissing &&
    name.trim().length >= 2 &&
    Boolean(checkIn && checkOut && checkOut > checkIn);
  const parsedError = create.isError ? parseApiError(create.error) : null;
  const mappedErrors = parsedError
    ? mapApiFieldErrors(parsedError.fieldErrors, {
        source: "booking-source",
        kind: "booking-kind",
        place_id: "booking-place",
        host_party_id: "booking-host",
        check_in_at: "booking-check-in",
        check_out_at: "booking-check-out",
        guest_count: "booking-guests",
        requester_name: "booking-name",
        requester_email: "booking-email",
        requester_phone: "booking-phone",
        purpose: "booking-purpose",
      })
    : { errors: {}, hasUnmappedErrors: false };
  const fieldErrors = mappedErrors.errors;
  const formError =
    parsedError &&
    (mappedErrors.hasUnmappedErrors || !Object.keys(mappedErrors.errors).length)
      ? parsedError.message
      : "";

  useEffect(() => {
    onSubmitStateChange({ canSubmit, isSubmitting: create.isPending });
  }, [canSubmit, create.isPending, onSubmitStateChange]);

  if (context.isPending) {
    return (
      <PanelState
        kind="loading"
        title="Loading this Site"
        description="Preparing booking options and local times."
      />
    );
  }

  if (context.isError) {
    return (
      <PanelState
        kind="error"
        title="Site context could not be loaded"
        description="Booking options and local times are unavailable."
        onRetry={() => void context.refetch()}
      />
    );
  }

  if (!domain || allowedKinds.length === 0) {
    return (
      <p className="rounded-lg border border-[var(--vms-border)] px-3 py-2 text-sm text-[var(--vms-ink-muted)]">
        Bookings cannot be taken for this Site yet — its workflow is not
        specified.
      </p>
    );
  }

  return (
    <form
      id={formId}
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!canSubmit || !siteTimezone) return;
        let start: Date;
        let end: Date;
        try {
          start = fromZonedDateTimeInputValue(checkIn, siteTimezone);
          setCheckInError("");
        } catch (cause) {
          setCheckInError(
            cause instanceof Error
              ? cause.message
              : "Enter a valid arrival time.",
          );
          return;
        }
        try {
          end = fromZonedDateTimeInputValue(checkOut, siteTimezone);
          setCheckOutError("");
        } catch (cause) {
          setCheckOutError(
            cause instanceof Error
              ? cause.message
              : "Enter a valid departure time.",
          );
          return;
        }
        create.mutate(
          {
            kind: reserving ? "reservation" : "booking",
            source,
            place_id: reserving ? null : placeId,
            host_party_id: needsHost ? hostId : null,
            check_in_at: start.toISOString(),
            check_out_at: end.toISOString(),
            guest_count: Math.max(1, Number(guestCount) || 1),
            requester_name: name.trim(),
            requester_email: email.trim() || null,
            requester_phone: phone.trim() || null,
            purpose: purpose.trim() || null,
          },
          { onSuccess: onCreated },
        );
      }}
    >
      <Field
        id="booking-source"
        label="How did they reach us?"
        error={fieldErrors["booking-source"]}
        required
      >
        {(control) => (
          <select
            {...control}
            className={fieldControlClassName}
            value={source}
            onChange={(event) =>
              setSource(event.target.value as AdminBookingCreateInput["source"])
            }
          >
            <option value="phone">Phone call</option>
            <option value="walk_in">Walk-in</option>
            <option value="staff">Other staff</option>
          </select>
        )}
      </Field>

      {reservable ? (
        <Field
          id="booking-kind"
          label="Hold or room?"
          description="A reservation holds nothing until a room is assigned."
          error={fieldErrors["booking-kind"]}
        >
          {(control) => (
            <select
              {...control}
              className={fieldControlClassName}
              value={kind}
              onChange={(event) =>
                setKind(event.target.value as AdminBookingCreateInput["kind"])
              }
            >
              <option value="booking">A named room</option>
              <option value="reservation">A reservation, no room yet</option>
            </select>
          )}
        </Field>
      ) : null}

      {reserving ? null : (
        <Field
          id="booking-place"
          label={domain === "hospitality" ? "Room" : "Place"}
          error={fieldErrors["booking-place"]}
          required
        >
          {(control) => (
            <select
              {...control}
              className={fieldControlClassName}
              value={placeId}
              onChange={(event) => {
                setPlaceId(event.target.value);
                setHostId("");
              }}
            >
              <option value="">Choose…</option>
              {bookable.map((place: Place) => (
                <option key={place.id} value={place.id}>
                  {place.name}
                </option>
              ))}
            </select>
          )}
        </Field>
      )}

      {needsHost ? (
        <Field
          id="booking-host"
          label="Resident being visited"
          description={
            placeId && hosts.length === 0
              ? "Nobody is registered at that place."
              : undefined
          }
          error={fieldErrors["booking-host"]}
          required
        >
          {(control) => (
            <select
              {...control}
              className={fieldControlClassName}
              value={hostId}
              onChange={(event) => setHostId(event.target.value)}
            >
              <option value="">Choose…</option>
              {hosts.map((item) => (
                <option key={item.id} value={item.party.id}>
                  {item.party.display_name}
                </option>
              ))}
            </select>
          )}
        </Field>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          id="booking-check-in"
          label="Arriving"
          error={fieldErrors["booking-check-in"] || checkInError}
          required
        >
          {(control) => (
            <input
              {...control}
              type="datetime-local"
              className={fieldControlClassName}
              value={checkIn}
              disabled={!siteTimezone}
              onChange={(event) => {
                setCheckIn(event.target.value);
                setCheckInError("");
              }}
            />
          )}
        </Field>
        <Field
          id="booking-check-out"
          label="Leaving"
          error={
            fieldErrors["booking-check-out"] ||
            checkOutError ||
            (checkIn && checkOut && checkOut <= checkIn
              ? "Leaving must be after arriving."
              : "")
          }
          required
        >
          {(control) => (
            <input
              {...control}
              type="datetime-local"
              className={fieldControlClassName}
              value={checkOut}
              disabled={!siteTimezone}
              onChange={(event) => {
                setCheckOut(event.target.value);
                setCheckOutError("");
              }}
            />
          )}
        </Field>
      </div>
      <p className="text-xs text-[var(--vms-ink-muted)]">
        {siteTimezone ? (
          `Times use the Site time zone: ${siteTimezone}.`
        ) : (
          <>
            Site time zone unavailable. Booking dates are disabled.{" "}
            <button
              type="button"
              className="font-medium text-[var(--vms-ink)] underline underline-offset-2"
              onClick={() => void context.refetch()}
            >
              Retry Site context
            </button>
          </>
        )}
      </p>

      <Field
        id="booking-guests"
        label="Guests"
        error={fieldErrors["booking-guests"]}
        required
      >
        {(control) => (
          <input
            {...control}
            type="number"
            min={1}
            max={50}
            className={fieldControlClassName}
            value={guestCount}
            onChange={(event) => setGuestCount(event.target.value)}
          />
        )}
      </Field>

      <Field
        id="booking-name"
        label="Who is it for?"
        error={fieldErrors["booking-name"]}
        required
      >
        {(control) => (
          <input
            {...control}
            className={fieldControlClassName}
            placeholder="Ilori Ayodeji"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        )}
      </Field>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field id="booking-email" label="Email" error={fieldErrors["booking-email"]}>
          {(control) => (
            <input
              {...control}
              type="email"
              className={fieldControlClassName}
              placeholder="name@ilori.com.ng"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          )}
        </Field>
        <Field id="booking-phone" label="Phone" error={fieldErrors["booking-phone"]}>
          {(control) => (
            <input
              {...control}
              type="tel"
              className={fieldControlClassName}
              placeholder="+234 08080..."
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
            />
          )}
        </Field>
      </div>

      <Field
        id="booking-purpose"
        label="Purpose"
        description="Optional."
        error={fieldErrors["booking-purpose"]}
      >
        {(control) => (
          <textarea
            {...control}
            rows={10}
            placeholder="Why are they coming?"
            className={fieldControlClassName}
            value={purpose}
            onChange={(event) => setPurpose(event.target.value)}
          ></textarea>
        )}
      </Field>

      {formError ? (
        <InlineAlert
          tone="danger"
          title="Booking could not be created"
          onDismiss={() => create.reset()}
        >
          {formError}
        </InlineAlert>
      ) : null}

      <p className="text-xs text-[var(--vms-ink-muted)]">
        It arrives as a request, so it still needs a decision.
      </p>
    </form>
  );
}
