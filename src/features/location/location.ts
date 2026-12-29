export interface AddressComponents {
  address_line_1?: string;
  address_line_2?: string;
  locality?: string;
  administrative_area?: string;
  postal_code?: string;
  country_code?: string;
}

export interface Coordinates {
  latitude: number | string;
  longitude: number | string;
}

export interface ManualLocationInput {
  address_components?: AddressComponents;
  coordinates?: Coordinates;
  provider_reference?: string;
}

export interface LocationResponse {
  formatted_address: string;
  address_components: AddressComponents | null;
  coordinates: Coordinates | null;
  verification_status: "unverified" | "verified";
  source: string | null;
  resolved_at: string | null;
  provider_reference: string | null;
}

export interface LocationDraft {
  address_line_1: string;
  address_line_2: string;
  locality: string;
  administrative_area: string;
  postal_code: string;
  country_code: string;
  latitude: string;
  longitude: string;
  provider_reference: string;
  provider_formatted_address: string;
}

export const emptyLocationDraft: LocationDraft = {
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
};

export function locationDraftFrom(
  location?: LocationResponse | null,
): LocationDraft {
  const components = location?.address_components;
  const coordinates = location?.coordinates;
  return {
    address_line_1: components?.address_line_1 ?? "",
    address_line_2: components?.address_line_2 ?? "",
    locality: components?.locality ?? "",
    administrative_area: components?.administrative_area ?? "",
    postal_code: components?.postal_code ?? "",
    country_code: components?.country_code ?? "",
    latitude: coordinates ? String(coordinates.latitude) : "",
    longitude: coordinates ? String(coordinates.longitude) : "",
    provider_reference: location?.provider_reference ?? "",
    provider_formatted_address: location?.provider_reference
      ? location.formatted_address
      : "",
  };
}

export function buildManualLocation(draft: LocationDraft): {
  location?: ManualLocationInput;
  coordinateError?: string;
  countryError?: string;
} {
  if (draft.provider_reference) {
    return { location: { provider_reference: draft.provider_reference } };
  }
  if (
    draft.country_code.trim() &&
    !/^[a-z]{2}$/i.test(draft.country_code.trim())
  ) {
    return { countryError: "Enter a two-letter ISO country code, such as NG." };
  }
  const components = Object.fromEntries(
    (
      [
        "address_line_1",
        "address_line_2",
        "locality",
        "administrative_area",
        "postal_code",
        "country_code",
      ] as const
    )
      .map((field) => [field, draft[field].trim()])
      .filter(([, value]) => value),
  ) as AddressComponents;
  if (components.country_code) {
    components.country_code = components.country_code.toUpperCase();
  }
  const hasLatitude = Boolean(draft.latitude.trim());
  const hasLongitude = Boolean(draft.longitude.trim());
  if (hasLatitude !== hasLongitude) {
    return { coordinateError: "Enter both latitude and longitude." };
  }

  let coordinates: Coordinates | undefined;
  if (hasLatitude && hasLongitude) {
    const latitude = Number(draft.latitude);
    const longitude = Number(draft.longitude);
    const validPrecision = (value: string) => /^-?\d+(\.\d{1,7})?$/.test(value);
    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180 ||
      !validPrecision(draft.latitude.trim()) ||
      !validPrecision(draft.longitude.trim())
    ) {
      return {
        coordinateError:
          "Use WGS 84 coordinates: latitude −90 to 90 and longitude −180 to 180, with up to 7 decimal places.",
      };
    }
    coordinates = { latitude, longitude };
  }

  if (Object.keys(components).length === 0 && !coordinates) return {};
  return {
    location: {
      ...(Object.keys(components).length > 0
        ? { address_components: components }
        : {}),
      ...(coordinates ? { coordinates } : {}),
    },
  };
}

export function buildLocationRequest(
  draft: LocationDraft,
  formattedAddress: string,
  baseline?: {
    location?: LocationResponse | null;
    address?: string;
    formattedAddress?: string;
  },
): {
  address?: string;
  location?: ManualLocationInput | null;
  coordinateError?: string;
  countryError?: string;
} {
  const trimmedAddress = formattedAddress.trim();
  const selectedProviderReference =
    draft.provider_reference &&
    draft.provider_formatted_address.trim() === trimmedAddress;
  const manualDraft = selectedProviderReference
    ? draft
    : {
        ...draft,
        provider_reference: "",
        provider_formatted_address: "",
        // The single address field is also the manual street line, so a
        // hand-typed address keeps a complete structured record.
        address_line_1: draft.address_line_1.trim() || trimmedAddress,
      };
  const built = buildManualLocation(manualDraft);
  if (built.coordinateError || built.countryError) return built;

  const baselineAddress = baseline?.formattedAddress ?? baseline?.address ?? "";
  const addressChanged =
    baseline === undefined || trimmedAddress !== baselineAddress;
  const baselineDraft = locationDraftFrom(baseline?.location);
  const locationContent = (locationDraft: LocationDraft) => ({
    address_line_1: locationDraft.address_line_1,
    address_line_2: locationDraft.address_line_2,
    locality: locationDraft.locality,
    administrative_area: locationDraft.administrative_area,
    postal_code: locationDraft.postal_code,
    country_code: locationDraft.country_code,
    latitude: locationDraft.latitude,
    longitude: locationDraft.longitude,
  });
  const manualLocationChanged =
    JSON.stringify(locationContent(manualDraft)) !==
    JSON.stringify(locationContent(baselineDraft));
  const providerChanged =
    selectedProviderReference &&
    draft.provider_reference !== baselineDraft.provider_reference;
  const locationChanged =
    baseline === undefined || manualLocationChanged || providerChanged;
  const clearStructuredAddress =
    !locationChanged &&
    addressChanged &&
    baseline?.location?.address_components != null;
  const location = locationChanged
    ? (built.location ?? (baseline?.location ? null : undefined))
    : clearStructuredAddress
      ? null
      : undefined;
  // A provider-owned address is written by the server from the resolved
  // result, so the client must not send its own copy of the text.
  const usesProvider =
    locationChanged && Boolean(built.location?.provider_reference);

  return {
    ...(addressChanged && !usesProvider ? { address: trimmedAddress } : {}),
    ...(location !== undefined ? { location } : {}),
  };
}

export function locationRequestFields(
  draft: LocationDraft,
  formattedAddress: string,
  existing?: { location?: LocationResponse | null; address: string },
) {
  const result = buildLocationRequest(
    draft,
    formattedAddress,
    existing && {
      location: existing.location,
      formattedAddress: existing.address,
    },
  );
  const {
    coordinateError: _coordinateError,
    countryError: _countryError,
    ...fields
  } = result;
  return fields;
}

const PROVIDER_LABELS: Record<string, string> = {
  google: "Google",
  here: "HERE",
  stub: "Stub (development)",
};

/** Human name for a location source; unknown sources stay as the server sent them. */
export function providerLabel(source?: string | null): string | null {
  if (!source) return null;
  return PROVIDER_LABELS[source.trim().toLowerCase()] ?? source;
}
