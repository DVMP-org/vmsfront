"use client";

import { queryKeys, type QueryContext } from "@/lib/query-keys";
import { FormEvent, useId, useState } from "react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { FacetPicker, type FacetItem } from "@/components/facets/FacetPicker";
import { Button } from "@/components/ui/Button";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { FormErrorSummary } from "@/components/ui/form/FormErrorSummary";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Modal } from "@/components/ui/Modal";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import { formatMoneyWithCode } from "@/lib/currency";
import { peopleApi } from "@/features/people/api";
import { placeRelationshipsApi } from "./api";
import {
  placeAssignmentCopyFor,
  placeRolesFor,
  type PlaceAssignmentCopy,
  type PlaceRole,
} from "./roles";

type PlaceAssignmentOption = {
  id: string;
  name: string;
  leaseable?: boolean;
  lease_rent_amount?: string | null;
  lease_currency?: string;
  lease_rent_cadence?: string | null;
  lease_deposit_amount?: string | null;
};

export function PlaceAssignmentModal({
  open,
  useCase,
  copy,
  title,
  placeLabel,
  roles,
  closedPlaceName,
  defaultPlaceId,
  siteId,
  places,
  contextKey,
  onClose,
  onSaved,
}: {
  open: boolean;
  /** Site use case: chooses the domain's roles and wording. */
  useCase?: string | null;
  /** Explicit overrides on top of the use case defaults. */
  copy?: Partial<PlaceAssignmentCopy>;
  title?: string;
  placeLabel?: string;
  roles?: PlaceRole[];
  /** Shown instead of a one-option select when the place is already fixed. */
  closedPlaceName?: string;
  defaultPlaceId?: string;
  siteId: string;
  places: PlaceAssignmentOption[];
  contextKey: QueryContext;
  onClose: () => void;
  onSaved: () => void;
}) {
  const client = useQueryClient();
  const formId = useId().replace(/:/g, "");
  const roleOptions = roles?.length ? roles : placeRolesFor(useCase);
  const labels = {
    ...placeAssignmentCopyFor(useCase),
    ...copy,
    ...(title ? { title } : {}),
    ...(placeLabel ? { placeLabel } : {}),
  } satisfies PlaceAssignmentCopy;
  const [placeId, setPlaceId] = useState(defaultPlaceId || places[0]?.id || "");
  const [personMode, setPersonMode] = useState<"existing" | "new">("existing");
  const [party, setParty] = useState<FacetItem | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState(roleOptions[0]?.value ?? "resident");
  const [effectiveFrom, setEffectiveFrom] = useState("");
  const [effectiveTo, setEffectiveTo] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const selectedPlace = places.find((place) => place.id === placeId);
  function clearFieldError(field: string) {
    setErrors((current) => {
      if (!current[field] && !current.form) return current;
      const next = { ...current };
      delete next[field];
      delete next.form;
      return next;
    });
  }
  const fieldErrors = Object.fromEntries(
    Object.entries(errors).filter(([field]) => field !== "form"),
  );
  const save = useMutation({
    mutationFn: async () => {
      const effective = {
        effective_from: effectiveFrom
          ? new Date(`${effectiveFrom}T00:00:00`).toISOString()
          : null,
        effective_to: effectiveTo
          ? new Date(`${effectiveTo}T00:00:00`).toISOString()
          : null,
      };
      let result;
      if (personMode === "new") {
        const added = await peopleApi.add(siteId, {
          place_id: placeId,
          display_name: displayName.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim() || undefined,
          role,
          ...effective,
        });
        result = added;
      } else {
        result = await placeRelationshipsApi.create({
          party_id: party!.value,
          place_id: placeId,
          role,
          status: "active",
          ...effective,
        });
      }

      return result;
    },
    onSuccess: () => {
      toast.success("Party attached to the place.");
      for (const queryKey of [
        ["auth", "verify"],
        queryKeys.relationships.all,
        queryKeys.people.all,
        queryKeys.places.all,
        ["place"],
        ["residential"],
        ["commercial"],
        ["hospitality"],
        ["mixed_use"],
      ])
        void client.invalidateQueries({ queryKey });
      onSaved();
    },
    onError: (error) => {
      const parsed = parseApiError(error);
      const controlIds = {
        place_id: "household-unit",
        party_id: "place-assignment-party",
        display_name: "resident-name",
        email: "resident-email",
        phone: "resident-phone",
        role: "household-role",
        effective_from: "effective-from",
        effective_to: "effective-to",
      };
      const mapped = mapApiFieldErrors(parsed.fieldErrors, controlIds);
      setErrors({
        ...mapped.errors,
        ...(mapped.hasUnmappedErrors || !Object.keys(mapped.errors).length
          ? { form: parsed.message }
          : {}),
      });
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (!placeId) next["household-unit"] = "Choose a place.";
    if (personMode === "existing" && !party) {
      next["place-assignment-party"] =
        `Choose the ${labels.partyLabel.toLowerCase()} joining this place.`;
    }
    if (personMode === "new" && !displayName.trim()) {
      next["resident-name"] = "Enter the party's name.";
    }
    if (
      personMode === "new" &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ) {
      next["resident-email"] = "Enter a valid email address.";
    }
    if (effectiveFrom && effectiveTo && effectiveTo <= effectiveFrom) {
      next["effective-to"] = "The end date must be after the start date.";
    }
    setErrors(next);
    if (Object.keys(next).length) return;
    save.mutate();
  }

  return (
    <Modal
      isOpen={open}
      onClose={() => {
        if (!save.isPending) onClose();
      }}
      title={labels.title}
      description={labels.description}
      size="md"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            className="min-h-11 sm:min-w-24"
            onClick={onClose}
            disabled={save.isPending}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form={formId}
            className="min-h-11 sm:min-w-32"
            isLoading={save.isPending}
            disabled={!places.length}
          >
            {labels.action}
          </Button>
        </div>
      }
    >
      <form id={formId} className="space-y-4" onSubmit={submit} noValidate>
        {!places.length ? (
          <div className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] p-4 text-sm">
            <p className="font-semibold">Choose a place first.</p>
            <p className="mt-1 text-[var(--vms-ink-muted)]">
              Select a place before adding a party.
            </p>
            <Button asChild variant="outline" className="mt-3">
              <Link href="/admin/places">Open places</Link>
            </Button>
          </div>
        ) : null}
        <FormErrorSummary errors={fieldErrors} />
        {errors.form ? (
          <InlineAlert tone="danger" title="Could not add this party">
            {errors.form}
          </InlineAlert>
        ) : null}
        {closedPlaceName && places.length === 1 ? (
          <div className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] px-3 py-2">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--vms-ink-muted)]">
              {labels.placeLabel}
            </p>
            <p className="mt-0.5 text-sm font-medium">
              {closedPlaceName ?? places[0].name}
            </p>
          </div>
        ) : (
          <Field
            id="household-unit"
            label={labels.placeLabel}
            required
            error={errors["household-unit"]}
          >
            {(control) => (
              <select
                {...control}
                className={fieldControlClassName}
                value={placeId}
                onChange={(event) => {
                  setPlaceId(event.target.value);
                  clearFieldError("household-unit");
                }}
              >
                {places.map((place) => (
                  <option key={place.id} value={place.id}>
                    {place.name}
                  </option>
                ))}
              </select>
            )}
          </Field>
        )}
        <fieldset>
          <legend className="text-sm font-semibold">{labels.partyLabel}</legend>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {(
              [
                ["existing", "Existing Party"],
                ["new", labels.newPartyLabel],
              ] as const
            ).map(([value, label]) => (
              <label
                key={value}
                className="flex min-h-11 cursor-pointer items-center gap-2 rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] px-3 text-sm font-medium"
              >
                <input
                  type="radio"
                  name="party-mode"
                  value={value}
                  checked={personMode === value}
                  onChange={() => {
                    setPersonMode(value);
                    setErrors({});
                  }}
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        {personMode === "existing" ? (
          <FacetPicker
            facet="parties"
            label={labels.partyLabel}
            value={party}
            id="place-assignment-party"
            onChange={(value) => {
              setParty(value);
              clearFieldError("place-assignment-party");
            }}
            contextKey={contextKey}
            error={errors["place-assignment-party"]}
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              id="resident-name"
              label="Full name"
              required
              error={errors["resident-name"]}
            >
              {(control) => (
                <input
                  {...control}
                  className={fieldControlClassName}
                  value={displayName}
                  onChange={(event) => {
                    setDisplayName(event.target.value);
                    clearFieldError("resident-name");
                  }}
                  autoComplete="name"
                />
              )}
            </Field>
            <Field
              id="resident-email"
              label="Email address"
              required
              error={errors["resident-email"]}
            >
              {(control) => (
                <input
                  {...control}
                  type="email"
                  inputMode="email"
                  className={fieldControlClassName}
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    clearFieldError("resident-email");
                  }}
                  autoComplete="email"
                />
              )}
            </Field>
            <Field
              id="resident-phone"
              label="Phone number"
              error={errors["resident-phone"]}
            >
              {(control) => (
                <input
                  {...control}
                  type="tel"
                  inputMode="tel"
                  className={fieldControlClassName}
                  value={phone}
                  onChange={(event) => {
                    setPhone(event.target.value);
                    clearFieldError("resident-phone");
                  }}
                  autoComplete="tel"
                />
              )}
            </Field>
          </div>
        )}
        <Field
          id="household-role"
          label="Relationship"
          required
          error={errors["household-role"]}
        >
          {(control) => (
            <select
              {...control}
              className={fieldControlClassName}
              value={role}
              onChange={(event) => {
                setRole(event.target.value);
                clearFieldError("household-role");
              }}
            >
              {roleOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          )}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            id="effective-from"
            label="Starts"
            error={errors["effective-from"]}
          >
            {(control) => (
              <input
                {...control}
                type="date"
                className={fieldControlClassName}
                value={effectiveFrom}
                onChange={(event) => {
                  setEffectiveFrom(event.target.value);
                  clearFieldError("effective-from");
                  clearFieldError("effective-to");
                }}
              />
            )}
          </Field>
          <Field
            id="effective-to"
            label="Relationship ends"
            error={errors["effective-to"]}
            description="Leave blank when the relationship has no planned end date. Lease dates are managed with the agreement."
          >
            {(control) => (
              <input
                {...control}
                type="date"
                className={fieldControlClassName}
                value={effectiveTo}
                onChange={(event) => {
                  setEffectiveTo(event.target.value);
                  clearFieldError("effective-to");
                }}
              />
            )}
          </Field>
        </div>
        {selectedPlace ? (
          <section className="space-y-2 rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] p-4">
            <div>
              <h3 className="text-sm font-semibold">
                {selectedPlace.leaseable
                  ? "Lease terms for this place"
                  : "This place is not leaseable"}
              </h3>
              <p className="mt-1 text-xs leading-5 text-[var(--vms-ink-muted)]">
                {selectedPlace.leaseable
                  ? "After this active resident, tenant or owner is assigned, Enfold sends a draft lease offer when the Place has valid rent terms. The Party reviews it in their Place workspace; billing starts only after acceptance and Site activation."
                  : "Leaseability belongs to the unit, not the household relationship. Edit this unit to configure its terms before preparing a lease offer."}
              </p>
            </div>
            {selectedPlace.leaseable ? (
              <dl className="grid gap-x-5 gap-y-2 text-sm sm:grid-cols-2">
                <div className="flex justify-between gap-3">
                  <dt className="text-[var(--vms-ink-muted)]">Rent</dt>
                  <dd className="font-medium tabular-nums">
                    {selectedPlace.lease_rent_amount
                      ? `${formatMoneyWithCode(selectedPlace.lease_rent_amount, selectedPlace.lease_currency || "NGN")} for the term · billed ${selectedPlace.lease_rent_cadence || "period not set"}`
                      : "Not set"}
                  </dd>
                </div>
                {selectedPlace.lease_deposit_amount ? (
                  <div className="flex justify-between gap-3">
                    <dt className="text-[var(--vms-ink-muted)]">Deposit</dt>
                    <dd className="font-medium tabular-nums">
                      {formatMoneyWithCode(
                        selectedPlace.lease_deposit_amount,
                        selectedPlace.lease_currency || "NGN",
                      )}
                    </dd>
                  </div>
                ) : null}
              </dl>
            ) : null}
            <Link
              href={`/admin/places/${encodeURIComponent(selectedPlace.id)}`}
              className="inline-flex min-h-9 items-center text-sm font-semibold text-[var(--vms-action)] underline-offset-2 hover:underline"
            >
              Edit place lease settings
            </Link>
          </section>
        ) : null}
      </form>
    </Modal>
  );
}
