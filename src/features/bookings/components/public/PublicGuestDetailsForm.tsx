"use client";

import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Input } from "@/components/ui/Input";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";

export interface PublicGuestDetails {
  name: string;
  email: string;
  phone: string;
  notes: string;
  guestCount: string;
}

/**
 * Screen 3: who is coming.
 *
 * Deliberately short. Passport numbers and document uploads are not asked for
 * here: they belong to pre-check-in, where the property has a reason to collect
 * them, and asking at the point of enquiry loses bookings for nothing.
 *
 * A contact is required by the server, and the form asks for whichever the guest
 * prefers rather than forcing both.
 */
export function PublicGuestDetailsForm({
  details,
  onChange,
  onBack,
  onContinue,
  error,
}: {
  details: PublicGuestDetails;
  onChange: (field: keyof PublicGuestDetails, value: string) => void;
  onBack: () => void;
  onContinue: () => void;
  error: string | null;
}) {
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const hasContact = Boolean(details.email.trim() || details.phone.trim());
  const guestCountValid =
    !details.guestCount ||
    (Number(details.guestCount) >= 1 && Number(details.guestCount) <= 50);
  const canContinue =
    details.name.trim().length >= 2 && hasContact && guestCountValid;

  function update(field: keyof PublicGuestDetails, value: string) {
    onChange(field, value);
    setFieldErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  function submit() {
    const next: Record<string, string> = {};
    if (details.name.trim().length < 2) {
      next.name = "Enter the lead guest's full name.";
    }
    if (!hasContact) {
      next.email = "Enter an email address or phone number.";
      next.phone = "Enter an email address or phone number.";
    }
    if (!guestCountValid) {
      next.guestCount = "Enter between 1 and 50 guests.";
    }
    setFieldErrors(next);
    if (Object.keys(next).length) return;
    onContinue();
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div>
        <h3 className="font-serif text-2xl text-[var(--vms-ink)]">
          Who should we contact?
        </h3>
        <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
          Share the lead guest&apos;s name and one way to reach you. Party size
          is optional.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          label="Full name"
          name="name"
          autoComplete="name"
          required
          error={fieldErrors.name}
          value={details.name}
          onChange={(event) => update("name", event.currentTarget.value)}
        />
        <Input
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          error={fieldErrors.email}
          value={details.email}
          onChange={(event) => update("email", event.currentTarget.value)}
        />
        <Input
          label="Phone"
          name="phone"
          type="tel"
          autoComplete="tel"
          error={fieldErrors.phone}
          value={details.phone}
          onChange={(event) => update("phone", event.currentTarget.value)}
        />
        <Input
          label="Number of guests (optional)"
          name="guest_count"
          type="number"
          min={1}
          max={50}
          error={fieldErrors.guestCount}
          value={details.guestCount}
          onChange={(event) => update("guestCount", event.currentTarget.value)}
        />
      </div>

      <Field id="public-guest-notes" label="Anything we should know?">
        {(control) => (
          <textarea
            {...control}
            name="notes"
            rows={3}
            value={details.notes}
            onChange={(event) => update("notes", event.currentTarget.value)}
            placeholder="Late arrival, accessibility needs, special requests"
            className={fieldControlClassName}
          />
        )}
      </Field>

      <p className="text-xs text-[var(--vms-ink-muted)]">
        {hasContact
          ? "We will use this to confirm your booking."
          : "An email address or a phone number is needed so the property can reach you."}
      </p>

      {error ? (
        <InlineAlert tone="danger" title="Details could not be saved">
          {error}
        </InlineAlert>
      ) : null}

      <div className="flex flex-wrap justify-between gap-2">
        <Button type="button" variant="ghost" onClick={onBack}>
          Back
        </Button>
        <Button type="submit" disabled={!canContinue}>
          Continue
        </Button>
      </div>
    </form>
  );
}
