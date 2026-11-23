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
import { LabelledSwitch } from "@/components/ui/LabelledSwitch";
import { Modal } from "@/components/ui/Modal";
import { parseApiError } from "@/lib/error-utils";
import { leasesApi, type ChargeRecurrence } from "@/features/leases/api";
import { peopleApi } from "@/features/people/api";
import { placeRelationshipsApi } from "./api";
import {
  placeAssignmentCopyFor,
  placeRolesFor,
  type PlaceAssignmentCopy,
  type PlaceRole,
} from "./roles";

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
  places: Array<{ id: string; name: string }>;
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
  const [withLease, setWithLease] = useState(false);
  const [rentAmount, setRentAmount] = useState("");
  const [rentCadence, setRentCadence] = useState<ChargeRecurrence>("monthly");
  const [errors, setErrors] = useState<Record<string, string>>({});
  function clearFieldError(field: string) {
    setErrors((current) => {
      if (!current[field] && !current.form) return current;
      const next = { ...current };
      delete next[field];
      delete next.form;
      return next;
    });
  }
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
      let partyId: string;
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
        partyId = added.party.id;
        result = added;
      } else {
        partyId = party!.value;
        result = await placeRelationshipsApi.create({
          party_id: partyId,
          place_id: placeId,
          role,
          status: "active",
          ...effective,
        });
      }

      // The lease is drafted last, only once the party really occupies the
      // space. A draft bills nothing, so a failure here leaves an attached
      // party rather than a lease against a party who never moved in.
      if (withLease) {
        await leasesApi.create({
          place_id: placeId,
          party_id: partyId,
          kind: useCase === "residential" ? "tenancy" : "lease",
          starts_at: effective.effective_from ?? new Date().toISOString(),
          ends_at: effective.effective_to,
          rent_amount: rentAmount,
          currency: "NGN",
          rent_cadence: rentCadence,
          notice_days: 30,
          charge_lines: [
            {
              name: "Rent",
              amount: rentAmount,
              recurrence: rentCadence,
              create_definition: false,
            },
          ],
        });
      }
      return result;
    },
    onSuccess: () => {
      toast.success("Party attached to the place.");
      if (withLease) {
        toast.success("Draft lease created — confirm it to start billing.");
      }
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
        ["leases"],
      ])
        void client.invalidateQueries({ queryKey });
      onSaved();
    },
    onError: (error) => setErrors({ form: parseApiError(error).message }),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (!placeId) next["household-unit"] = "Choose a place.";
    if (personMode === "existing" && !party) {
      next.party = `Choose the ${labels.partyLabel.toLowerCase()} joining this place.`;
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
      next.effective_to = "The end date must be after the start date.";
    }
    if (withLease && !(Number(rentAmount) > 0)) {
      next["lease-rent"] = "Enter the rent this lease bills.";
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
        <FormErrorSummary errors={errors} />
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
            onChange={(value) => {
              setParty(value);
              clearFieldError("party");
            }}
            contextKey={contextKey}
            error={errors.party}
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
            <Field id="resident-phone" label="Phone number">
              {(control) => (
                <input
                  {...control}
                  type="tel"
                  inputMode="tel"
                  className={fieldControlClassName}
                  value={phone}
                  onChange={(event) => {
                    setPhone(event.target.value);
                    clearFieldError("phone");
                  }}
                  autoComplete="tel"
                />
              )}
            </Field>
          </div>
        )}
        <Field id="household-role" label="Relationship" required>
          {(control) => (
            <select
              {...control}
              className={fieldControlClassName}
              value={role}
              onChange={(event) => {
                setRole(event.target.value);
                clearFieldError("role");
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
          <Field id="effective-from" label="Starts">
            {(control) => (
              <input
                {...control}
                type="date"
                className={fieldControlClassName}
                value={effectiveFrom}
                onChange={(event) => {
                  setEffectiveFrom(event.target.value);
                  clearFieldError("effective_to");
                }}
              />
            )}
          </Field>
          <Field
            id="effective-to"
            label="Lease / occupancy ends"
            error={errors.effective_to}
            description="Required for fixed-term leases; leave blank for open-ended occupancy."
          >
            {(control) => (
              <input
                {...control}
                type="date"
                className={fieldControlClassName}
                value={effectiveTo}
                onChange={(event) => {
                  setEffectiveTo(event.target.value);
                  clearFieldError("effective_to");
                }}
              />
            )}
          </Field>
        </div>
        <LabelledSwitch
          id="also-draft-lease"
          checked={withLease}
          onChange={(checked) => {
            setWithLease(checked);
            clearFieldError("lease-rent");
          }}
          label="Also draft a lease for this party"
          description="Creates a draft using the dates above, with a Rent charge line. A draft bills nothing until you confirm it on the lease register, where you can add other charges first."
        />
        {withLease ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              id="lease-rent"
              label="Rent per period"
              required
              error={errors["lease-rent"]}
            >
              {(control) => (
                <input
                  {...control}
                  type="number"
                  inputMode="decimal"
                  min="0.01"
                  step="0.01"
                  className={fieldControlClassName}
                  value={rentAmount}
                  onChange={(event) => {
                    setRentAmount(event.target.value);
                    clearFieldError("lease-rent");
                  }}
                  placeholder="500000.00"
                />
              )}
            </Field>
            <Field id="lease-rent-cadence" label="Billed">
              {(control) => (
                <select
                  {...control}
                  className={fieldControlClassName}
                  value={rentCadence}
                  onChange={(event) => {
                    setRentCadence(event.target.value as ChargeRecurrence);
                    clearFieldError("lease-rent");
                  }}
                >
                  <option value="monthly">Monthly</option>
                  <option value="quarterly">Quarterly</option>
                  <option value="biannual">Every 6 months</option>
                  <option value="yearly">Yearly</option>
                </select>
              )}
            </Field>
          </div>
        ) : null}
      </form>
    </Modal>
  );
}
