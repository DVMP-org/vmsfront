"use client";

import { useEffect, useState } from "react";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { formatDate } from "@/lib/datetime";
import { locationApi, type LocationSuggestion } from "./api";
import type { LocationDraft, LocationResponse } from "./location";

const fields: {
  key: keyof Pick<
    LocationDraft,
    | "address_line_1"
    | "address_line_2"
    | "locality"
    | "administrative_area"
    | "postal_code"
    | "country_code"
  >;
  label: string;
  autoComplete?: string;
}[] = [
  {
    key: "address_line_1",
    label: "Street or landmark",
    autoComplete: "address-line1",
  },
  {
    key: "address_line_2",
    label: "Building, floor or unit",
    autoComplete: "address-line2",
  },
  {
    key: "locality",
    label: "City or locality",
    autoComplete: "address-level2",
  },
  {
    key: "administrative_area",
    label: "State or region",
    autoComplete: "address-level1",
  },
  { key: "postal_code", label: "Postal code", autoComplete: "postal-code" },
  { key: "country_code", label: "Country code" },
];

export function LocationFields({
  idPrefix,
  value,
  onChange,
  coordinateError,
  countryError,
  disabled = false,
  existingLocation,
  formattedAddress,
  onFormattedAddressChange,
}: {
  idPrefix: string;
  value: LocationDraft;
  onChange: (value: LocationDraft) => void;
  coordinateError?: string;
  countryError?: string;
  disabled?: boolean;
  existingLocation?: LocationResponse | null;
  formattedAddress?: string;
  onFormattedAddressChange?: (value: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [suggestions, setSuggestions] = useState<LocationSuggestion[]>([]);
  const [searchError, setSearchError] = useState("");
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    const query = search.trim();
    if (query.length < 3) {
      setSuggestions([]);
      setSearchError("");
      return;
    }
    let active = true;
    const timer = window.setTimeout(() => {
      setSearching(true);
      locationApi
        .autocomplete(query)
        .then((items) => {
          if (active) {
            setSuggestions(items);
            setSearchError("");
          }
        })
        .catch(() => {
          if (active) {
            setSuggestions([]);
            setSearchError(
              "Address search is unavailable. You can enter it manually.",
            );
          }
        })
        .finally(() => {
          if (active) setSearching(false);
        });
    }, 300);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [search]);

  function field(
    key: keyof LocationDraft,
    label: string,
    autoComplete?: string,
  ) {
    return (
      <Field
        key={key}
        id={`${idPrefix}-${key}`}
        label={label}
        description={
          key === "country_code"
            ? "Two-letter ISO code, such as NG or GB."
            : undefined
        }
        error={
          key === "country_code"
            ? countryError
            : key === "latitude" || key === "longitude"
              ? coordinateError
              : undefined
        }
      >
        {(control) => (
          <input
            {...control}
            className={fieldControlClassName}
            autoComplete={autoComplete}
            inputMode={
              key === "latitude" || key === "longitude" ? "decimal" : undefined
            }
            maxLength={
              key === "country_code"
                ? 2
                : key === "postal_code"
                  ? 32
                  : key === "locality" || key === "administrative_area"
                    ? 120
                    : 255
            }
            disabled={disabled}
            value={value[key]}
            onChange={(event) => {
              const replacingProviderLocation =
                Boolean(value.provider_reference) ||
                existingLocation?.source === "here";
              onChange({
                ...value,
                ...(existingLocation?.source === "here"
                  ? { latitude: "", longitude: "" }
                  : {}),
                [key]: event.target.value,
                provider_reference: "",
                provider_formatted_address: "",
              });
              if (replacingProviderLocation) onFormattedAddressChange?.("");
            }}
          />
        )}
      </Field>
    );
  }

  return (
    <fieldset className="space-y-4 rounded-[var(--vms-radius-card)] border border-[var(--vms-line)] p-4">
      <legend className="px-1 text-sm font-semibold text-[var(--vms-ink)]">
        Address details
      </legend>
      <p className="text-sm text-[var(--vms-ink-muted)]">
        {existingLocation?.verification_status === "verified"
          ? "This address was verified by a location provider. Editing these details will replace that verification with manual data."
          : "Add the parts you know. Manual details remain unverified until an address lookup is configured."}
      </p>
      <Field
        id={`${idPrefix}-search`}
        label="Find an address"
        description="Search for a street address or landmark, then choose a match to add its map location. HERE lookup results are cleared before 30 days; enter details without selecting a HERE result if you need them kept longer."
      >
        {(control) => (
          <input
            {...control}
            className={fieldControlClassName}
            autoComplete="off"
            placeholder="Start typing an address"
            value={search}
            disabled={disabled}
            onChange={(event) => setSearch(event.target.value)}
          />
        )}
      </Field>
      {searching ? (
        <p className="text-xs text-[var(--vms-ink-muted)]" role="status">
          Searching addresses…
        </p>
      ) : null}
      {searchError ? (
        <p className="text-xs text-[var(--vms-danger)]" role="status">
          {searchError}
        </p>
      ) : null}
      {suggestions.length > 0 ? (
        <div
          className="space-y-2"
          role="listbox"
          aria-label="Address suggestions"
        >
          {suggestions.map((suggestion) => (
            <button
              key={suggestion.provider_reference}
              type="button"
              role="option"
              aria-selected={false}
              className="block w-full rounded-md border border-[var(--vms-line)] px-3 py-2 text-left text-sm hover:bg-[var(--vms-surface-muted)]"
              onClick={() => {
                onChange({
                  ...value,
                  address_line_1: "",
                  address_line_2: "",
                  locality: "",
                  administrative_area: "",
                  postal_code: "",
                  country_code: "",
                  latitude: "",
                  longitude: "",
                  provider_reference: suggestion.provider_reference,
                  provider_formatted_address: suggestion.formatted_address,
                });
                onFormattedAddressChange?.(suggestion.formatted_address);
                setSearch("");
                setSuggestions([]);
              }}
            >
              {suggestion.formatted_address}
              <span className="ml-2 text-xs text-[var(--vms-ink-muted)]">
                {suggestion.result_type}
              </span>
            </button>
          ))}
          <p className="text-xs text-[var(--vms-ink-muted)]">Powered by HERE</p>
        </div>
      ) : null}
      {formattedAddress ? (
        <p className="text-xs text-[var(--vms-ink-muted)]">
          Selected: {formattedAddress}
        </p>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map(({ key, label, autoComplete }) =>
          field(key, label, autoComplete),
        )}
      </div>
      {existingLocation?.verification_status === "verified" ? (
        <p className="text-xs text-[var(--vms-ink-muted)]">
          Verified
          {existingLocation.source ? ` by ${existingLocation.source}` : ""}
          {existingLocation.resolved_at
            ? ` · ${formatDate(existingLocation.resolved_at)}`
            : ""}
        </p>
      ) : existingLocation?.verification_status === "unverified" &&
        existingLocation.source === "legacy" ? (
        <p className="text-xs text-[var(--vms-ink-muted)]">
          Existing address text is unverified. Add structured details to update
          it.
        </p>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        {field("latitude", "Latitude")}
        {field("longitude", "Longitude")}
      </div>
    </fieldset>
  );
}
