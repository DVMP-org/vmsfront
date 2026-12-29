"use client";

import { useEffect, useState } from "react";
import { Plus, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { parseApiError } from "@/lib/error-utils";
import {
  fromZonedDateTimeInputValue,
  toZonedDateTimeInputValue,
} from "@/lib/datetime";
import { Button } from "@/components/ui/Button";
import { FormDrawer, FormRecordSummary } from "@/components/ui/form/FormDrawer";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { FormSection } from "@/components/ui/form/FormSection";
import { type CreateVisitAuthorizationInput } from "./api";
import { MAX_INVITATION_GUESTS, clampMaxUses } from "./lib";
import { useCreateInvitation } from "./queries";
import { createGuestDraft, updateGuest, type GuestDraft } from "./lib";

export function InvitationComposer({
  isOpen,
  onClose,
  siteId,
  siteTimezone,
  timezoneLoading,
  timezoneError,
  onRetryTimezone,
  destinationPlaceId,
  destinationName,
  partyName,
  partyEmail,
  onCreated,
}: {
  isOpen: boolean;
  onClose: () => void;
  siteId: string | null;
  siteTimezone: string | null;
  timezoneLoading: boolean;
  timezoneError: string | null;
  onRetryTimezone: () => void;
  destinationPlaceId: string;
  destinationName: string;
  partyName: string;
  partyEmail?: string | null;
  onCreated: () => void | Promise<void>;
}) {
  const [guests, setGuests] = useState<GuestDraft[]>([createGuestDraft()]);
  const [purpose, setPurpose] = useState("");
  const [maxUses, setMaxUses] = useState("1");
  const [validFrom, setValidFrom] = useState("");
  const [validTo, setValidTo] = useState("");
  const [windowTouched, setWindowTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [invalidGuestIds, setInvalidGuestIds] = useState<string[]>([]);
  const createInvitation = useCreateInvitation({
    onSuccess: async () => {
      toast.success("Invitation submitted");
      setGuests([createGuestDraft()]);
      setPurpose("");
      setMaxUses("1");
      setInvalidGuestIds([]);
      setError(null);
      await onCreated();
    },
    onError: (mutationError) => setError(parseApiError(mutationError).message),
  });

  useEffect(() => {
    if (!isOpen) {
      setWindowTouched(false);
      return;
    }
    if (!siteTimezone || windowTouched) return;
    const now = new Date();
    setValidFrom(toZonedDateTimeInputValue(now, siteTimezone));
    setValidTo(
      toZonedDateTimeInputValue(
        new Date(now.getTime() + 4 * 60 * 60 * 1000),
        siteTimezone,
      ),
    );
  }, [isOpen, siteTimezone, windowTouched]);

  let windowStart: Date | null = null;
  let windowEnd: Date | null = null;
  if (siteTimezone) {
    try {
      windowStart = fromZonedDateTimeInputValue(validFrom, siteTimezone);
      windowEnd = fromZonedDateTimeInputValue(validTo, siteTimezone);
    } catch {
      windowStart = null;
      windowEnd = null;
    }
  }
  const windowHours =
    windowStart && windowEnd && windowEnd > windowStart
      ? Math.round(
          ((windowEnd.getTime() - windowStart.getTime()) / 3_600_000) * 10,
        ) / 10
      : null;

  function applyWindow(hours: number, dayOffset = 0) {
    if (!siteTimezone) return;
    let base: Date;
    let end: Date;
    if (dayOffset > 0) {
      const siteNow = toZonedDateTimeInputValue(new Date(), siteTimezone);
      const [year, month, day] = siteNow.slice(0, 10).split("-").map(Number);
      const nextDay = new Date(Date.UTC(year, month - 1, day + dayOffset))
        .toISOString()
        .slice(0, 10);
      base = fromZonedDateTimeInputValue(`${nextDay}T09:00`, siteTimezone);
      end = fromZonedDateTimeInputValue(`${nextDay}T20:00`, siteTimezone);
    } else {
      const siteNow = toZonedDateTimeInputValue(new Date(), siteTimezone);
      const [date, time] = siteNow.split("T");
      const [hour, minute] = time.split(":").map(Number);
      const roundedMinute = Math.floor(minute / 15) * 15;
      base = fromZonedDateTimeInputValue(
        `${date}T${String(hour).padStart(2, "0")}:${String(roundedMinute).padStart(2, "0")}`,
        siteTimezone,
      );
      end = new Date(base.getTime() + hours * 3_600_000);
    }
    setWindowTouched(true);
    setValidFrom(toZonedDateTimeInputValue(base, siteTimezone));
    setValidTo(toZonedDateTimeInputValue(end, siteTimezone));
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!siteId) {
      setError(
        "This workspace is missing its Site reference. Reload the workspace and try again.",
      );
      return;
    }
    if (!siteTimezone) {
      setError("The Site time zone is unavailable. Retry before submitting.");
      return;
    }
    const missingGuest = guests.findIndex(
      (guest) => !guest.display_name.trim(),
    );
    if (missingGuest !== -1) {
      setInvalidGuestIds(
        guests
          .filter((guest) => !guest.display_name.trim())
          .map((guest) => guest.id),
      );
      setError(`Enter visitor ${missingGuest + 1}’s name.`);
      return;
    }
    setInvalidGuestIds([]);
    let start: Date;
    let end: Date;
    try {
      start = fromZonedDateTimeInputValue(validFrom, siteTimezone);
      end = fromZonedDateTimeInputValue(validTo, siteTimezone);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Choose a valid access window.",
      );
      return;
    }
    if (end <= start) {
      setError("The access window must end after it starts.");
      return;
    }
    const input: CreateVisitAuthorizationInput = {
      site_id: siteId,
      destination_place_id: destinationPlaceId,
      valid_from: start.toISOString(),
      valid_to: end.toISOString(),
      max_uses: clampMaxUses(maxUses),
      purpose: purpose.trim() || null,
      guests: guests.map((guest) => ({
        display_name: guest.display_name.trim(),
        email: guest.email.trim() || undefined,
        phone: guest.phone.trim() || undefined,
      })),
    };
    createInvitation.mutate(input);
  }

  return (
    <FormDrawer
      isOpen={isOpen}
      onClose={onClose}
      title="Create invitation"
      description={`Invite visitors to ${destinationName}.`}
      onSubmit={submit}
      submitLabel="Submit invitation"
      isSubmitting={createInvitation.isPending}
      canSubmit={Boolean(siteId && siteTimezone && !timezoneLoading)}
      size="lg"
      footerNote={
        siteId
          ? `${guests.length} ${guests.length === 1 ? "visitor" : "visitors"}${
              windowHours
                ? ` · ${windowHours} hour${windowHours === 1 ? "" : "s"} of access`
                : ""
            }`
          : "This workspace is missing its Site reference"
      }
      error={
        timezoneError ? `Site time zone unavailable: ${timezoneError}` : error
      }
    >
      {!siteId ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-[var(--vms-radius-control)] border border-[var(--vms-warning)] bg-[var(--vms-warning-subtle)] px-3 py-2.5 text-sm text-[var(--vms-warning)]"
        >
          <ShieldAlert aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="min-w-0 flex-1">
            This workspace is missing its Site reference, so the invitation
            cannot be submitted. Reload the workspace and try again.
          </p>
        </div>
      ) : null}
      <FormRecordSummary
        title={destinationName}
        meta={`Hosted by ${partyName}`}
        trailing={
          partyEmail ? (
            <span className="min-w-0 truncate text-xs text-[var(--vms-ink-muted)]">
              {partyEmail}
            </span>
          ) : undefined
        }
      />

      <FormSection
        title="Visit window"
        description="Everything the checkpoint operator needs to honour this invitation."
      >
        <p className="text-xs leading-5 text-[var(--vms-ink-muted)]">
          {siteTimezone
            ? `Times use the Site time zone (${siteTimezone}).`
            : timezoneLoading
              ? "Loading the Site time zone before setting this visit window."
              : "The Site time zone is unavailable; retry before setting this visit window."}
        </p>
        {timezoneError ? (
          <div className="flex items-center gap-3 text-xs text-[var(--vms-danger)]">
            <span>{timezoneError}</span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onRetryTimezone}
            >
              Retry time zone
            </Button>
          </div>
        ) : null}
        <Field
          id="invitation-purpose"
          label="Purpose"
          hint="Shown on the invitation and at the gate."
        >
          {(control) => (
            <input
              {...control}
              value={purpose}
              onChange={(event) => setPurpose(event.target.value)}
              placeholder="Visit, delivery, meeting…"
              className={fieldControlClassName}
            />
          )}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="invitation-valid-from" label="Access starts" required>
            {(control) => (
              <input
                {...control}
                type="datetime-local"
                value={validFrom}
                onChange={(event) => {
                  setWindowTouched(true);
                  setValidFrom(event.target.value);
                }}
                disabled={!siteTimezone || timezoneLoading}
                className={fieldControlClassName}
              />
            )}
          </Field>
          <Field id="invitation-valid-to" label="Access ends" required>
            {(control) => (
              <input
                {...control}
                type="datetime-local"
                value={validTo}
                onChange={(event) => {
                  setWindowTouched(true);
                  setValidTo(event.target.value);
                }}
                disabled={!siteTimezone || timezoneLoading}
                className={fieldControlClassName}
              />
            )}
          </Field>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[var(--vms-ink-muted)]">
            Quick fill
          </span>
          {[
            { label: "Next 4 hours", hours: 4, offset: 0 },
            { label: "Next 8 hours", hours: 8, offset: 0 },
            { label: "Tomorrow, 9am–8pm", hours: 11, offset: 1 },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              disabled={!siteTimezone || timezoneLoading}
              onClick={() => applyWindow(preset.hours, preset.offset)}
              className="inline-flex min-h-11 items-center rounded-full border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] px-3 text-xs font-semibold text-[var(--vms-ink)] transition hover:border-[var(--vms-line-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
            >
              {preset.label}
            </button>
          ))}
        </div>
        <Field
          id="invitation-max-uses"
          label="Maximum entries"
          hint="How many times the visitor may pass through a checkpoint."
        >
          {(control) => (
            <input
              {...control}
              type="number"
              inputMode="numeric"
              step={1}
              min={1}
              max={100}
              value={maxUses}
              onChange={(event) => setMaxUses(event.target.value)}
              onBlur={() => setMaxUses(String(clampMaxUses(maxUses)))}
              className={fieldControlClassName}
            />
          )}
        </Field>
      </FormSection>

      <FormSection
        title="Visitors"
        description={`Everyone covered by this invitation. Up to ${MAX_INVITATION_GUESTS} visitors.`}
      >
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold text-[var(--vms-ink-muted)]">
            {guests.length} of {MAX_INVITATION_GUESTS} added
          </p>
          <button
            type="button"
            disabled={guests.length >= MAX_INVITATION_GUESTS}
            onClick={() =>
              setGuests((current) => [...current, createGuestDraft()])
            }
            className="inline-flex min-h-11 items-center gap-1.5 rounded-[var(--vms-radius-control)] border border-[var(--vms-line-strong)] bg-[var(--vms-surface)] px-3 text-xs font-semibold text-[var(--vms-ink)] transition hover:bg-[var(--vms-surface-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden />
            Add another guest
          </button>
        </div>
        <div className="space-y-3">
          {guests.map((guest, index) => {
            const invalid = invalidGuestIds.includes(guest.id);
            return (
              <div
                key={guest.id}
                className={`rounded-[var(--vms-radius-control)] border bg-[var(--vms-surface)] p-3 ${
                  invalid
                    ? "border-[var(--vms-danger)]"
                    : "border-[var(--vms-line)]"
                }`}
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden
                      className="grid h-6 w-6 place-items-center rounded-full bg-[var(--vms-surface-subtle)] text-[11px] font-semibold text-[var(--vms-ink)]"
                    >
                      {index + 1}
                    </span>
                    <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--vms-ink-muted)]">
                      Guest {index + 1}
                    </span>
                  </div>
                  {guests.length > 1 ? (
                    <button
                      type="button"
                      aria-label={`Remove guest ${index + 1}`}
                      onClick={() =>
                        setGuests((current) =>
                          current.filter((item) => item.id !== guest.id),
                        )
                      }
                      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[var(--vms-radius-control)] px-2 text-xs font-semibold text-[var(--vms-danger)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                    >
                      Remove
                    </button>
                  ) : null}
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <Field
                    id={`invitation-guest-${guest.id}-name`}
                    label={
                      index === 0
                        ? "Visitor name"
                        : `Additional visitor ${index} name`
                    }
                    required
                    error={invalid ? "Enter this visitor's name." : undefined}
                  >
                    {(control) => (
                      <input
                        {...control}
                        value={guest.display_name}
                        onChange={(event) => {
                          updateGuest(
                            setGuests,
                            guest.id,
                            "display_name",
                            event.target.value,
                          );
                          if (event.target.value.trim()) {
                            setInvalidGuestIds((current) =>
                              current.filter((id) => id !== guest.id),
                            );
                            setError(null);
                          }
                        }}
                        placeholder="Full name"
                        autoComplete="name"
                        className={fieldControlClassName}
                      />
                    )}
                  </Field>
                  <Field
                    id={`invitation-guest-${guest.id}-email`}
                    label={
                      index === 0
                        ? "Email"
                        : `Additional visitor ${index} email`
                    }
                  >
                    {(control) => (
                      <input
                        {...control}
                        type="email"
                        value={guest.email}
                        onChange={(event) =>
                          updateGuest(
                            setGuests,
                            guest.id,
                            "email",
                            event.target.value,
                          )
                        }
                        placeholder="Optional"
                        autoComplete="email"
                        className={fieldControlClassName}
                      />
                    )}
                  </Field>
                  <Field
                    id={`invitation-guest-${guest.id}-phone`}
                    label={
                      index === 0
                        ? "Phone"
                        : `Additional visitor ${index} phone`
                    }
                  >
                    {(control) => (
                      <input
                        {...control}
                        type="tel"
                        value={guest.phone}
                        onChange={(event) =>
                          updateGuest(
                            setGuests,
                            guest.id,
                            "phone",
                            event.target.value,
                          )
                        }
                        placeholder="Optional"
                        autoComplete="tel"
                        className={fieldControlClassName}
                      />
                    )}
                  </Field>
                </div>
              </div>
            );
          })}
        </div>
      </FormSection>
    </FormDrawer>
  );
}
