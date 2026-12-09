"use client";

import { useEffect, useState } from "react";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { formatDate } from "@/lib/datetime";
import { AddressMap } from "./AddressMap";
import { locationApi, type LocationSuggestion } from "./api";
import {
  locationDraftFrom,
  providerLabel,
  type LocationDraft,
  type LocationResponse,
} from "./location";

const detailFields: {
  key: keyof Pick<
    LocationDraft,
    | "address_line_2"
    | "locality"
    | "administrative_area"
    | "postal_code"
    | "country_code"
  >;
  label: string;
  autoComplete: string;
}[] = [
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
    { key: "country_code", label: "Country code", autoComplete: "country" },
];

function coordinateValue(raw: string): number | null {
  if (!raw.trim()) return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

export function LocationFields({
  idPrefix,
  value,
  onChange,
  formattedAddress,
  onFormattedAddressChange,
  coordinateError,
  countryError,
  addressError,
  disabled = false,
  existingLocation,
}: {
  idPrefix: string;
  value: LocationDraft;
  onChange: (value: LocationDraft) => void;
    /** The address is one field: the autocomplete input is also manual entry. */
    formattedAddress: string;
    onFormattedAddressChange: (value: string) => void;
  coordinateError?: string;
  countryError?: string;
    addressError?: string;
  disabled?: boolean;
    existingLocation?: LocationResponse | null;
}) {
  const [typedQuery, setTypedQuery] = useState("");
  const [suggestions, setSuggestions] = useState<LocationSuggestion[]>([]);
  const [searchError, setSearchError] = useState("");
  const [searching, setSearching] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [resolveError, setResolveError] = useState("");
  const [activeIndex, setActiveIndex] = useState(-1);

  useEffect(() => {
    const query = typedQuery.trim();
    if (query.length < 3) {
      setSuggestions([]);
      setSearchError("");
      setActiveIndex(-1);
      return;
    }
    let active = true;
    const timer = window.setTimeout(() => {
      setSearching(true);
      locationApi
        .autocomplete(query)
        .then((items) => {
          if (!active) return;
          setSuggestions(items);
          setSearchError("");
          setActiveIndex(-1);
        })
        .catch(() => {
          if (!active) return;
          setSuggestions([]);
          setSearchError(
            "Address search is unavailable. You can enter it manually.",
          );
        })
        .finally(() => {
          if (active) setSearching(false);
        });
    }, 300);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [typedQuery]);

  const latitude = coordinateValue(value.latitude);
  const longitude = coordinateValue(value.longitude);
  const provider = providerLabel(existingLocation?.source);
  const listboxId = `${idPrefix}-suggestions`;
  const open = suggestions.length > 0;

  function updateAddress(next: string) {
    setTypedQuery(next);
    setResolveError("");
    onFormattedAddressChange(next);
    // Provider components describe the previous address, so editing the text
    // turns the record back into a manual, unverified location.
    const replacingProviderLocation =
      Boolean(value.provider_reference) ||
      existingLocation?.verification_status === "verified";
    onChange({
      ...value,
      ...(replacingProviderLocation
        ? {
          address_line_1: "",
          address_line_2: "",
          locality: "",
          administrative_area: "",
          postal_code: "",
          country_code: "",
          latitude: "",
          longitude: "",
          provider_reference: "",
          provider_formatted_address: "",
        }
        : {}),
    });
  }

  async function selectSuggestion(suggestion: LocationSuggestion) {
    setSuggestions([]);
    setActiveIndex(-1);
    setSearchError("");
    setResolveError("");
    onFormattedAddressChange(suggestion.formatted_address);
    onChange({
      ...value,
      provider_reference: suggestion.provider_reference,
      provider_formatted_address: suggestion.formatted_address,
    });
    setResolving(true);
    try {
      const resolved = await locationApi.resolve(suggestion.provider_reference);
      onChange(locationDraftFrom(resolved));
      onFormattedAddressChange(resolved.formatted_address);
    } catch {
      setResolveError(
        "That address could not be pinpointed. Choose another result or enter the details below.",
      );
    } finally {
      setResolving(false);
    }
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (!open) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActiveIndex((current) => {
        const next = current + step;
        if (next < 0) return suggestions.length - 1;
        if (next >= suggestions.length) return 0;
        return next;
      });
      return;
    }
    if (event.key === "Enter" && activeIndex >= 0) {
      event.preventDefault();
      void selectSuggestion(suggestions[activeIndex]);
      return;
    }
    if (event.key === "Escape") {
      setSuggestions([]);
      setActiveIndex(-1);
    }
  }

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
            onChange={(event) =>
              onChange({ ...value, [key]: event.target.value })
            }
          />
        )}
      </Field>
    );
  }

  return (
    <fieldset className="space-y-4 rounded-[var(--vms-radius-card)] border border-[var(--vms-line)] p-4">
      <legend className="px-1 text-sm font-semibold text-[var(--vms-ink)]">
        Location
      </legend>
      <Field
        id={`${idPrefix}-address`}
        label="Address"
        error={addressError}
        description={
          existingLocation?.verification_status === "verified"
            ? `Verified by ${provider ?? "a location provider"}. Changing the address removes the verification.`
            : "Start typing a street, building or landmark, then choose a match to place the pin."
        }
      >
        {(control) => (
          <div className="relative">
            <input
              {...control}
              role="combobox"
              aria-expanded={open}
              aria-controls={listboxId}
              aria-autocomplete="list"
              aria-activedescendant={
                open && activeIndex >= 0
                  ? `${idPrefix}-suggestion-${activeIndex}`
                  : undefined
              }
              className={fieldControlClassName}
              autoComplete="off"
              placeholder="e.g. 14 Broad Street, Lagos"
              value={formattedAddress}
              disabled={disabled}
              onChange={(event) => updateAddress(event.target.value)}
              onKeyDown={handleKeyDown}
              onBlur={() => window.setTimeout(() => setSuggestions([]), 120)}
            />
            {open ? (
              <ul
                id={listboxId}
                role="listbox"
                aria-label="Address suggestions"
                className="absolute inset-x-0 top-full z-20 mt-1 max-h-64 overflow-auto rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-[var(--vms-surface)] py-1 shadow-lg"
              >
                {suggestions.map((suggestion, index) => (
                  <li key={suggestion.provider_reference} role="presentation">
                    <button
                      type="button"
                      id={`${idPrefix}-suggestion-${index}`}
                      role="option"
                      aria-selected={index === activeIndex}
                      className={`block w-full px-3 py-2 text-left text-sm ${index === activeIndex
                          ? "bg-[var(--vms-surface-muted)]"
                          : "hover:bg-[var(--vms-surface-muted)]"
                        }`}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => void selectSuggestion(suggestion)}
                    >
                      <span className="block font-medium">
                        {suggestion.main_text || suggestion.formatted_address}
                      </span>
                      {suggestion.secondary_text ? (
                        <span className="block text-xs text-[var(--vms-ink-muted)]">
                          {suggestion.secondary_text}
                        </span>
                      ) : null}
                    </button>
                  </li>
                ))}
                <li
                  role="presentation"
                  className="px-3 pt-1 text-xs text-[var(--vms-ink-muted)]"
                >
                  Powered by {providerLabel(suggestions[0]?.provider)}
                </li>
              </ul>
            ) : null}
          </div>
        )}
      </Field>
      {searching || resolving ? (
        <p className="text-xs text-[var(--vms-ink-muted)]" role="status">
          {resolving
            ? "Placing the address on the map…"
            : "Searching addresses…"}
        </p>
      ) : null}
      {searchError || resolveError ? (
        <p className="text-xs text-[var(--vms-danger)]" role="status">
          {searchError || resolveError}
        </p>
      ) : null}

      <AddressMap
        latitude={latitude}
        longitude={longitude}
        disabled={disabled}
        label={`Map preview for ${formattedAddress || "the address"}`}
        onPick={(nextLatitude, nextLongitude) => {
          setResolveError("");
          onChange({
            ...value,
            latitude: nextLatitude.toFixed(6),
            longitude: nextLongitude.toFixed(6),
            provider_reference: "",
            provider_formatted_address: "",
          });
        }}
      />

      <details className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)]">
        <summary className="cursor-pointer px-3 py-2 text-sm font-medium text-[var(--vms-ink)]">
          More address details (optional)
        </summary>
        <div className="space-y-4 border-t border-[var(--vms-line)] p-3">
          <div className="grid gap-4 sm:grid-cols-2">
            {detailFields.map(({ key, label, autoComplete }) =>
              field(key, label, autoComplete),
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {field("latitude", "Latitude")}
            {field("longitude", "Longitude")}
          </div>
        </div>
      </details>

      {existingLocation?.verification_status === "verified" ? (
        <p className="text-xs text-[var(--vms-ink-muted)]">
          Verified{provider ? ` by ${provider}` : ""}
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
    </fieldset>
  );
}
