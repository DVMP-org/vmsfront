"use client";

import { useEffect, useState } from "react";
import { Plus, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import {
  fromZonedDateTimeInputValue,
  toZonedDateTimeInputValue,
} from "@/lib/datetime";
import { Button } from "@/components/ui/Button";
import { FormDrawer, FormRecordSummary } from "@/components/ui/form/FormDrawer";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { FormSection } from "@/components/ui/form/FormSection";
import { FormErrorSummary } from "@/components/ui/form/FormErrorSummary";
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
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const createInvitation = useCreateInvitation({
    onSuccess: async () => {
      toast.success("Invitation submitted");
      setGuests([createGuestDraft()]);
      setPurpose("");
      setMaxUses("1");
      setLocalErrors({});
      setFormError(null);
      await onCreated();
    },
  });
  const requestError = createInvitation.isError
    ? parseApiError(createInvitation.error)
    : null;
  const controlIds: Record<string, string> = {
    valid_from: "invitation-valid-from",
    valid_to: "invitation-valid-to",
    max_uses: "invitation-max-uses",
    purpose: "invitation-purpose",
  };
  guests.forEach((guest, index) => {
    controlIds[`guests.${index}.display_name`] =
      `invitation-guest-${guest.id}-name`;
    controlIds[`guests.${index}.name`] =
      `invitation-guest-${guest.id}-name`;
    controlIds[`guests.${index}.email`] =
      `invitation-guest-${guest.id}-email`;
    controlIds[`guests.${index}.phone`] =
      `invitation-guest-${guest.id}-phone`;
  });
  const mappedRequestErrors = requestError
    ? mapApiFieldErrors(requestError.fieldErrors, controlIds)
    : { errors: {}, hasUnmappedErrors: false };
  const fieldErrors = { ...mappedRequestErrors.errors, ...localErrors };
  const requestErrorAlert =
    requestError &&
    (mappedRequestErrors.hasUnmappedErrors ||
      !Object.keys(mappedRequestErrors.errors).length)
      ? requestError.message
      : null;

  function clearFieldError(fieldId: string) {
    setLocalErrors((current) => {
      if (!current[fieldId]) return current;
      const next = { ...current };
      delete next[fieldId];
      return next;
    });
    setFormError(null);
    if (createInvitation.isError) createInvitation.reset();
  }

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
    clearFieldError("invitation-valid-from");
    clearFieldError("invitation-valid-to");
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    if (createInvitation.isError) createInvitation.reset();
    if (!siteId) {
      setFormError(
        "This workspace is missing its Site reference. Reload the workspace and try again.",
      );
      return;
    }
    if (!siteTimezone) {
      setFormError("The Site time zone is unavailable. Retry before submitting.");
      return;
    }
    const nextErrors: Record<string, string> = {};
    guests.forEach((guest, index) => {
      if (!guest.display_name.trim()) {
        nextErrors[`invitation-guest-${guest.id}-name`] =
          `Enter visitor ${index + 1}’s name.`;
      }
    });
    let start: Date | null = null;
    let end: Date | null = null;
    try {
      start = fromZonedDateTimeInputValue(validFrom, siteTimezone);
    } catch (error) {
      nextErrors["invitation-valid-from"] =
        error instanceof Error ? error.message : "Choose a valid access window.";
    }
    try {
      end = fromZonedDateTimeInputValue(validTo, siteTimezone);
    } catch (error) {
      nextErrors["invitation-valid-to"] =
        error instanceof Error ? error.message : "Choose a valid access window.";
    }
    if (start && end && end <= start) {
      nextErrors["invitation-valid-to"] =
        "The access window must end after it starts.";
    }
    setLocalErrors(nextErrors);
    if (Object.keys(nextErrors).length || !start || !end) return;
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
        timezoneError
          ? `Site time zone unavailable: ${timezoneError}`
          : formError ?? requestErrorAlert
      }
    >
      <FormErrorSummary errors={fieldErrors} />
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
          error={fieldErrors["invitation-purpose"]}
        >
          {(control) => (
            <input
              {...control}
              value={purpose}
              onChange={(event) => {
                setPurpose(event.target.value);
                clearFieldError("invitation-purpose");
              }}
              placeholder="Visit, delivery, meeting…"
              className={fieldControlClassName}
            />
          )}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            id="invitation-valid-from"
            label="Access starts"
            required
            error={fieldErrors["invitation-valid-from"]}
          >
            {(control) => (
              <input
                {...control}
                type="datetime-local"
                value={validFrom}
                onChange={(event) => {
                  setWindowTouched(true);
                  setValidFrom(event.target.value);
                  clearFieldError("invitation-valid-from");
                }}
                disabled={!siteTimezone || timezoneLoading}
                className={fieldControlClassName}
              />
            )}
          </Field>
          <Field
            id="invitation-valid-to"
            label="Access ends"
            required
            error={fieldErrors["invitation-valid-to"]}
          >
            {(control) => (
              <input
                {...control}
                type="datetime-local"
                value={validTo}
                onChange={(event) => {
                  setWindowTouched(true);
                  setValidTo(event.target.value);
                  clearFieldError("invitation-valid-to");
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
          error={fieldErrors["invitation-max-uses"]}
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
              onChange={(event) => {
                setMaxUses(event.target.value);
                clearFieldError("invitation-max-uses");
              }}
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
            const nameFieldId = `invitation-guest-${guest.id}-name`;
            const emailFieldId = `invitation-guest-${guest.id}-email`;
            const phoneFieldId = `invitation-guest-${guest.id}-phone`;
            const invalid = Boolean(fieldErrors[nameFieldId]);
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
                    error={fieldErrors[nameFieldId]}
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
                          clearFieldError(nameFieldId);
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
                    error={fieldErrors[emailFieldId]}
                  >
                    {(control) => (
                      <input
                        {...control}
                        type="email"
                        value={guest.email}
                        onChange={(event) => {
                          updateGuest(
                            setGuests,
                            guest.id,
                            "email",
                            event.target.value,
                          );
                          clearFieldError(emailFieldId);
                        }}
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
                    error={fieldErrors[phoneFieldId]}
                  >
                    {(control) => (
                      <input
                        {...control}
                        type="tel"
                        value={guest.phone}
                        onChange={(event) => {
                          updateGuest(
                            setGuests,
                            guest.id,
                            "phone",
                            event.target.value,
                          );
                          clearFieldError(phoneFieldId);
                        }}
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
