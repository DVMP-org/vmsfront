"use client";

import { FormEvent, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/Button";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { LocationFields } from "@/features/location/LocationFields";
import {
  buildLocationRequest,
  locationDraftFrom,
  locationRequestFields,
  type LocationDraft,
} from "@/features/location/location";
import { FormErrorSummary } from "@/components/ui/form/FormErrorSummary";
import { Modal } from "@/components/ui/Modal";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import { useAppStore } from "@/store/app-store";
import { placesApi, type PlaceTreeNode } from "@/features/places/api";
import {
  PlaceLeaseOfferFields,
  placeLeaseFieldControlIds,
} from "@/features/places/PlaceLeaseOfferFields";
import type { PlaceInput } from "@/features/places/api";

import { commercialSpaceKind, commercialSpaceTypes } from "../contracts";
import type { InventoryRow } from "../lib";

export function CommercialSpaceModal({
  open,
  space,
  parents,
  onClose,
  onSaved,
}: {
  open: boolean;
  space?: InventoryRow | null;
  parents: PlaceTreeNode[];
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const selectedSite = useAppStore((state) => state.selectedSite);
  const [name, setName] = useState(space?.name || "");
  const [parentId, setParentId] = useState(
    space?.parent_id || parents[0]?.id || "",
  );
  const [buildingType, setBuildingType] = useState(
    space?.building_type || "office",
  );
  const structuralKind = commercialSpaceKind(buildingType);
  const [address, setAddress] = useState(space?.address || "");
  const [location, setLocation] = useState<LocationDraft>(() =>
    locationDraftFrom(space?.location),
  );
  const [locationCountryError, setLocationCountryError] = useState("");
  const [description, setDescription] = useState(space?.description || "");
  const [leaseable, setLeaseable] = useState(space?.leaseable || false);
  const [leaseRentAmount, setLeaseRentAmount] = useState(
    space?.lease_rent_amount || "",
  );
  const [leaseCurrency, setLeaseCurrency] = useState(
    space?.lease_currency || "NGN",
  );
  const [leaseRentCadence, setLeaseRentCadence] = useState<
    NonNullable<PlaceInput["lease_rent_cadence"]> | ""
  >(space?.lease_rent_cadence || "");
  const [leaseDepositAmount, setLeaseDepositAmount] = useState(
    space?.lease_deposit_amount || "",
  );
  const [leaseNoticeDays, setLeaseNoticeDays] = useState(
    String(space?.lease_notice_days ?? 30),
  );
  const [leaseTermMonths, setLeaseTermMonths] = useState(
    space?.lease_term_months ? String(space.lease_term_months) : "",
  );
  const [leaseDocumentIds, setLeaseDocumentIds] = useState<string[]>(
    space?.lease_document_ids ?? [],
  );
  const [leaseFolderIds, setLeaseFolderIds] = useState<string[]>(
    space?.lease_folder_ids ?? [],
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  function clearFieldErrors(...fields: string[]) {
    setErrors((current) => {
      const next = { ...current };
      fields.forEach((field) => delete next[field]);
      delete next.form;
      return next;
    });
  }
  const leaseTerms = {
    leaseable,
    lease_rent_amount: leaseable ? leaseRentAmount || null : null,
    lease_currency: leaseable ? leaseCurrency.trim().toUpperCase() : "NGN",
    lease_rent_cadence: leaseable ? leaseRentCadence || null : null,
    lease_deposit_amount:
      leaseable && leaseDepositAmount ? leaseDepositAmount : null,
    lease_notice_days: leaseable ? Number(leaseNoticeDays || 0) : 30,
    lease_term_months:
      leaseable && leaseTermMonths ? Number(leaseTermMonths) : null,
    lease_document_ids: leaseable ? leaseDocumentIds : [],
    lease_folder_ids: leaseable ? leaseFolderIds : [],
  };
  const save = useMutation({
    mutationFn: async () => {
      if (!space) {
        return placesApi.create({
          site_id:
            parents.find((parent) => parent.id === parentId)?.site_id ||
            parents[0]?.site_id ||
            selectedSite?.id ||
            "",
          name: name.trim(),
          kind: structuralKind,
          building_type: buildingType,
          ...locationRequestFields(location, address),
          description: description.trim(),
          parent_id: parentId || null,
          ...leaseTerms,
        });
      }

      const updated = await placesApi.update(space.id, {
        name: name.trim(),
        ...locationRequestFields(location, address, space),
        description: description.trim(),
        ...leaseTerms,
      });
      if ((space.parent_id ?? "") !== parentId) {
        await placesApi.move(space.id, parentId || null);
      }
      return updated;
    },
    onSuccess: async () => {
      toast.success(
        space ? "Commercial space updated." : "Commercial space added.",
      );
      await onSaved();
    },
    onError: (error) => {
      const parsed = parseApiError(error);
      const mapped = mapApiFieldErrors(parsed.fieldErrors, {
        name: "commercial-name",
        building_type: "commercial-type",
        parent_id: "commercial-parent",
        address: "commercial-address",
        description: "commercial-description",
        ...placeLeaseFieldControlIds,
      });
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
    if (name.trim().length < 2) next["commercial-name"] = "Enter a space name.";
    const locationRequest = buildLocationRequest(
      location,
      address,
      space ?? undefined,
    );
    if (locationRequest.coordinateError)
      next.location = locationRequest.coordinateError;
    setLocationCountryError(locationRequest.countryError ?? "");
    if (locationRequest.countryError)
      next.location_country = locationRequest.countryError;
    if (leaseable && (!(Number(leaseRentAmount) > 0) || !leaseRentCadence)) {
      if (!(Number(leaseRentAmount) > 0)) {
        next[placeLeaseFieldControlIds.lease_rent_amount] =
          "Enter a rent amount greater than zero.";
      }
      if (!leaseRentCadence) {
        next[placeLeaseFieldControlIds.lease_rent_cadence] =
          "Choose a rent cadence.";
      }
    }
    setErrors(next);
    if (Object.keys(next).length) return;
    save.mutate();
  }

  return (
    <Modal
      isOpen={open}
      onClose={onClose}
      title={space ? "Edit commercial space" : "Add commercial space"}
      description="Commercial inventory uses canonical Places; rent, tenants and access attach to the same space."
    >
      <form className="space-y-4" onSubmit={submit} noValidate>
        <FormErrorSummary
          errors={Object.fromEntries(
            Object.entries(errors).filter(([field]) => field !== "form"),
          )}
        />
        {errors.form ? (
          <p role="alert" className="text-sm text-[var(--vms-danger)]">
            {errors.form}
          </p>
        ) : null}
        <Field
          id="commercial-name"
          label="Space name"
          required
          error={errors["commercial-name"]}
        >
          {(control) => (
            <input
              {...control}
              className={fieldControlClassName}
              value={name}
              onChange={(event) => {
                clearFieldErrors("commercial-name");
                setName(event.target.value);
              }}
              placeholder="Suite 4A · Harbour Offices"
            />
          )}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            id="commercial-type"
            label="Space type"
            required
            error={errors["commercial-type"]}
            description={
              structuralKind === "building"
                ? "Buildings can contain spaces and other buildings."
                : "Only a building can contain this space."
            }
          >
            {(control) => (
              <select
                {...control}
                className={fieldControlClassName}
                value={buildingType}
                disabled={!!space}
                onChange={(event) => {
                  clearFieldErrors("commercial-type", "commercial-parent");
                  const nextType = event.target.value;
                  setBuildingType(nextType);
                  // A new building starts at the top level; a space defaults to
                  // the first building but can still be cleared to top level.
                  setParentId(
                    commercialSpaceKind(nextType) === "building"
                      ? ""
                      : (parents[0]?.id ?? ""),
                  );
                }}
              >
                {commercialSpaceTypes.map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field
            id="commercial-parent"
            label="Building"
            description={
              space
                ? "Move this place to another building, or leave it at the top level of the Site."
                : structuralKind === "building"
                  ? "Optional — nest this building inside another one, or leave it at the top level."
                  : "Optional — leave empty to create it at the top level of this Site. Only buildings can contain other places."
            }
            error={errors["commercial-parent"]}
          >
            {(control) => (
              <select
                {...control}
                className={fieldControlClassName}
                value={parentId}
                onChange={(event) => {
                  clearFieldErrors("commercial-parent");
                  setParentId(event.target.value);
                }}
              >
                <option value="">
                  {structuralKind === "building"
                    ? "Top level of this Site"
                    : "No building — top level of this Site"}
                </option>
                {parents
                  .filter((parent) => parent.id !== space?.id)
                  .map((parent) => (
                    <option key={parent.id} value={parent.id}>
                      {parent.name}
                    </option>
                  ))}
              </select>
            )}
          </Field>
        </div>
        <Field
          id="commercial-address"
          label="Address"
          error={errors["commercial-address"]}
        >
          {(control) => (
            <input
              {...control}
              className={fieldControlClassName}
              value={address}
              maxLength={1024}
              onChange={(event) => {
                clearFieldErrors("commercial-address");
                setAddress(event.target.value);
              }}
            />
          )}
        </Field>
        <LocationFields
          idPrefix="commercial-location"
          value={location}
          onChange={(value) => {
            setLocation(value);
            setLocationCountryError("");
            clearFieldErrors("location", "location_country");
          }}
          coordinateError={errors.location}
          countryError={locationCountryError}
          existingLocation={space?.location}
          formattedAddress={address}
          onFormattedAddressChange={setAddress}
        />
        <Field
          id="commercial-description"
          label="Description"
          error={errors["commercial-description"]}
        >
          {(control) => (
            <textarea
              {...control}
              className={`${fieldControlClassName} min-h-24 py-2`}
              value={description}
              onChange={(event) => {
                clearFieldErrors("commercial-description");
                setDescription(event.target.value);
              }}
            />
          )}
        </Field>
        <section className="space-y-3 border-t border-[var(--vms-line)] pt-4">
          <div>
            <h2 className="text-sm font-semibold">Lease terms</h2>
            <p className="mt-1 text-xs leading-5 text-[var(--vms-ink-muted)]">
              Set the default terms for offers on this space. Agreement dates,
              documents and charge plans belong to each lease.
            </p>
          </div>
          <PlaceLeaseOfferFields
            siteId={selectedSite?.id}
            documentIds={leaseDocumentIds}
            folderIds={leaseFolderIds}
            useCase="commercial"
            leaseable={leaseable}
            rentAmount={leaseRentAmount}
            currency={leaseCurrency}
            cadence={leaseRentCadence}
            depositAmount={leaseDepositAmount}
            noticeDays={leaseNoticeDays}
            termMonths={leaseTermMonths}
            onLeaseableChange={setLeaseable}
            onRentAmountChange={setLeaseRentAmount}
            onCurrencyChange={setLeaseCurrency}
            onCadenceChange={(value) =>
              setLeaseRentCadence(value as typeof leaseRentCadence)
            }
            onDepositAmountChange={setLeaseDepositAmount}
            onNoticeDaysChange={setLeaseNoticeDays}
            onTermMonthsChange={setLeaseTermMonths}
            onDocumentIdsChange={setLeaseDocumentIds}
            onFolderIdsChange={setLeaseFolderIds}
            errors={errors}
            onClearErrors={clearFieldErrors}
          />
        </section>
        <div className="flex flex-col-reverse gap-2 border-t border-[var(--vms-line)] pt-4 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={save.isPending}>
            {space ? "Save space" : "Add space"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
