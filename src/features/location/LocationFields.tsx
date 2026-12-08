"use client";

import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import type { LocationDraft } from "./location";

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
  { key: "address_line_1", label: "Street or landmark", autoComplete: "address-line1" },
  { key: "address_line_2", label: "Building, floor or unit", autoComplete: "address-line2" },
  { key: "locality", label: "City or locality", autoComplete: "address-level2" },
  { key: "administrative_area", label: "State or region", autoComplete: "address-level1" },
  { key: "postal_code", label: "Postal code", autoComplete: "postal-code" },
  { key: "country_code", label: "Country code" },
];

export function LocationFields({
  idPrefix,
  value,
  onChange,
  coordinateError,
}: {
  idPrefix: string;
  value: LocationDraft;
  onChange: (value: LocationDraft) => void;
  coordinateError?: string;
}) {
  function field(key: keyof LocationDraft, label: string, autoComplete?: string) {
    return (
      <Field
        key={key}
        id={`${idPrefix}-${key}`}
        label={label}
        description={key === "country_code" ? "Two-letter ISO code, such as NG or GB." : undefined}
        error={key === "latitude" || key === "longitude" ? coordinateError : undefined}
      >
        {(control) => (
          <input
            {...control}
            className={fieldControlClassName}
            autoComplete={autoComplete}
            inputMode={key === "latitude" || key === "longitude" ? "decimal" : undefined}
            maxLength={
              key === "country_code"
                ? 2
                : key === "postal_code"
                  ? 32
                  : key === "locality" || key === "administrative_area"
                    ? 120
                    : 255
            }
            value={value[key]}
            onChange={(event) => onChange({ ...value, [key]: event.target.value })}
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
        Add the parts you know. Manual details remain unverified until an address lookup is configured.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map(({ key, label, autoComplete }) =>
          field(key, label, autoComplete),
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {field("latitude", "Latitude")}
        {field("longitude", "Longitude")}
      </div>
    </fieldset>
  );
}
