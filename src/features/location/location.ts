export interface AddressComponents {
  address_line_1?: string;
  address_line_2?: string;
  locality?: string;
  administrative_area?: string;
  postal_code?: string;
  country_code?: string;
}

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface ManualLocationInput {
  address_components?: AddressComponents;
  coordinates?: Coordinates;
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
  };
}

export function buildManualLocation(draft: LocationDraft): {
  location?: ManualLocationInput;
  coordinateError?: string;
} {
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
