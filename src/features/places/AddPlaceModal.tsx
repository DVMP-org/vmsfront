"use client";

import { useId, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/Button";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { LocationFields } from "@/features/location/LocationFields";
import {
  buildLocationRequest,
  emptyLocationDraft,
  locationRequestFields,
  type LocationDraft,
} from "@/features/location/location";
import { FormErrorSummary } from "@/components/ui/form/FormErrorSummary";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Modal } from "@/components/ui/Modal";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import { contextApi } from "@/features/context/api";
import { type Place, type PlaceInput } from "@/features/places/api";
import {
  PlaceLeaseOfferFields,
  placeLeaseFieldControlIds,
} from "@/features/places/PlaceLeaseOfferFields";
import { type SiteDetail, sitesApi } from "@/features/sites/api";

export function AddPlaceModal({
  open,
  site,
  context,
  onClose,
  onSaved,
}: {
  open: boolean;
  site: SiteDetail;
  context: string;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const catalog = useQuery({
    queryKey: ["context-catalog", context],
    queryFn: contextApi.catalog,
  });
  const [name, setName] = useState("");
  const [kind, setKind] = useState<PlaceInput["kind"]>("building");
  const [buildingType, setBuildingType] = useState("");
  const [address, setAddress] = useState("");
  const [location, setLocation] = useState<LocationDraft>({
    ...emptyLocationDraft,
  });
  const [locationError, setLocationError] = useState("");
  const [countryError, setCountryError] = useState("");
  const [description, setDescription] = useState("");
  const [leaseable, setLeaseable] = useState(false);
  const [leaseRentAmount, setLeaseRentAmount] = useState("");
  const [leaseCurrency, setLeaseCurrency] = useState("NGN");
  const [leaseRentCadence, setLeaseRentCadence] = useState<
    NonNullable<PlaceInput["lease_rent_cadence"]> | ""
  >("");
  const [leaseDepositAmount, setLeaseDepositAmount] = useState("");
  const [leaseNoticeDays, setLeaseNoticeDays] = useState("30");
  const [leaseTermMonths, setLeaseTermMonths] = useState("");
  const [leaseDocumentIds, setLeaseDocumentIds] = useState<string[]>([]);
  const [leaseFolderIds, setLeaseFolderIds] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const formId = useId().replace(/:/g, "");
  function clearFieldErrors(...fields: string[]) {
    setErrors((current) => {
      const next = { ...current };
      fields.forEach((field) => delete next[field]);
      delete next.form;
      return next;
    });
  }
  const mutation = useMutation({
    mutationFn: () =>
      sitesApi.createPlace(site.id, {
        name: name.trim(),
        kind,
        building_type: buildingType || null,
        ...locationRequestFields(location, address),
        description: description.trim(),
        leaseable,
        lease_rent_amount: leaseable ? leaseRentAmount : null,
        lease_currency: leaseCurrency,
        lease_rent_cadence: leaseable ? leaseRentCadence || null : null,
        lease_deposit_amount:
          leaseable && leaseDepositAmount ? leaseDepositAmount : null,
        lease_notice_days: Number(leaseNoticeDays),
        lease_term_months:
          leaseable && leaseTermMonths ? Number(leaseTermMonths) : null,
        lease_document_ids: leaseable ? leaseDocumentIds : [],
        lease_folder_ids: leaseable ? leaseFolderIds : [],
      }),
    onSuccess: onSaved,
    onError: (error) => {
      const parsed = parseApiError(error);
      const mapped = mapApiFieldErrors(parsed.fieldErrors, {
        name: "place-name",
        kind: "place-kind",
        building_type: "place-type",
        address: "place-address",
        description: "place-description",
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
  return (
    <Modal
      isOpen={open}
      onClose={onClose}
      title="Add a Place"
      description={`This Place will belong to ${site.name}.`}
      size="lg"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            form={formId}
            disabled={mutation.isPending || !name.trim()}
          >
            {mutation.isPending ? "Adding…" : "Add Place"}
          </Button>
        </div>
      }
    >
      <form
        id={formId}
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          clearFieldErrors("place-name");
          const locationRequest = buildLocationRequest(location, address);
          setLocationError(locationRequest.coordinateError ?? "");
          setCountryError(locationRequest.countryError ?? "");
          if (locationRequest.coordinateError || locationRequest.countryError)
            return;
          if (!name.trim()) {
            setErrors({ "place-name": "Enter a Place name." });
            return;
          }
          mutation.mutate();
        }}
      >
        <FormErrorSummary
          errors={Object.fromEntries(
            Object.entries(errors).filter(([field]) => field !== "form"),
          )}
        />
        {errors.form ? (
          <InlineAlert tone="danger" title="Place could not be added">
            {errors.form}
          </InlineAlert>
        ) : null}
        <Field
          id="place-name"
          label="Place name"
          required
          error={errors["place-name"]}
        >
          {(control) => (
            <input
              {...control}
              className={fieldControlClassName}
              value={name}
              onChange={(event) => {
                clearFieldErrors("place-name");
                setName(event.target.value);
              }}
            />
          )}
        </Field>
        <Field
          id="place-kind"
          label="Structure"
          required
          error={errors["place-kind"]}
        >
          {(control) => (
            <select
              {...control}
              className={fieldControlClassName}
              value={kind}
              onChange={(event) => {
                clearFieldErrors("place-kind", "place-type");
                setKind(event.target.value as PlaceInput["kind"]);
                setBuildingType("");
              }}
            >
              <option value="building">Building</option>
              <option value="unit">Unit</option>
              <option value="room">Room</option>
              <option value="space">Space</option>
            </select>
          )}
        </Field>
        <Field id="place-type" label="Place type" error={errors["place-type"]}>
          {(control) => (
            <select
              {...control}
              className={fieldControlClassName}
              value={buildingType}
              onChange={(event) => {
                clearFieldErrors("place-type");
                setBuildingType(event.target.value);
              }}
            >
              <option value="">Not specified</option>
              {catalog.data?.building_types
                .filter((type) => type.kinds.includes(kind))
                .map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
            </select>
          )}
        </Field>
        <LocationFields
          idPrefix="place-location"
          value={location}
          onChange={(value) => {
            setLocation(value);
            setLocationError("");
            setCountryError("");
            clearFieldErrors("location");
          }}
          coordinateError={locationError}
          addressError={errors["place-address"]}
          countryError={countryError}
          formattedAddress={address}
          onFormattedAddressChange={setAddress}
        />
        <Field
          id="place-description"
          label="Description"
          error={errors["place-description"]}
        >
          {(control) => (
            <textarea
              {...control}
              className={fieldControlClassName}
              value={description}
              onChange={(event) => {
                clearFieldErrors("place-description");
                setDescription(event.target.value);
              }}
              rows={3}
            />
          )}
        </Field>
        <PlaceLeaseOfferFields
          siteId={site.id}
          documentIds={leaseDocumentIds}
          folderIds={leaseFolderIds}
          useCase={site.use_case}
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
      </form>
    </Modal>
  );
}
