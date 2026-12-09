import { describe, expect, it } from "vitest";
import {
  buildManualLocation,
  buildLocationRequest,
  emptyLocationDraft,
  locationDraftFrom,
} from "./location";

describe("manual location input", () => {
  it("formats structured components and keeps coordinates paired", () => {
    const result = buildManualLocation({
      ...emptyLocationDraft,
      address_line_1: "  12 Marina Road ",
      locality: "Lagos",
      country_code: "NG",
      latitude: "6.4541",
      longitude: "3.3947",
    });

    expect(result).toEqual({
      location: {
        address_components: {
          address_line_1: "12 Marina Road",
          locality: "Lagos",
          country_code: "NG",
        },
        coordinates: { latitude: 6.4541, longitude: 3.3947 },
      },
    });
  });

  it("rejects incomplete and out-of-range coordinates", () => {
    expect(
      buildManualLocation({ ...emptyLocationDraft, latitude: "6.4" })
        .coordinateError,
    ).toBe("Enter both latitude and longitude.");
    expect(
      buildManualLocation({
        ...emptyLocationDraft,
        latitude: "91",
        longitude: "3.3",
      }).coordinateError,
    ).toMatch(/WGS 84/);
  });

  it("loads saved components and coordinates into the editor draft", () => {
    expect(
      locationDraftFrom({
        formatted_address: "12 Marina Road, Lagos, NG",
        address_components: {
          address_line_1: "12 Marina Road",
          locality: "Lagos",
        },
        coordinates: { latitude: 6.4, longitude: 3.3 },
        verification_status: "unverified",
        source: "manual",
        resolved_at: null,
        provider_reference: null,
      }),
    ).toMatchObject({
      address_line_1: "12 Marina Road",
      locality: "Lagos",
      latitude: "6.4",
      longitude: "3.3",
    });
  });

  it("preserves a verified location on unrelated edits", () => {
    const saved = {
      formatted_address: "12 Marina Road, Lagos, NG",
      address_components: {
        address_line_1: "12 Marina Road",
        locality: "Lagos",
        country_code: "NG",
      },
      coordinates: { latitude: 6.4, longitude: 3.3 },
      verification_status: "verified" as const,
      source: "provider",
      resolved_at: "2026-01-01T00:00:00Z",
      provider_reference: "record-1",
    };
    expect(
      buildLocationRequest(locationDraftFrom(saved), saved.formatted_address, {
        location: saved,
        formattedAddress: saved.formatted_address,
      }),
    ).toEqual({});
  });

  it("sends a provider reference without copying the server-owned address", () => {
    const draft = {
      ...emptyLocationDraft,
      provider_reference: "google:ChIJBroadStreetLagos",
      provider_formatted_address: "14 Broad Street, Lagos, Nigeria",
    };
    expect(
      buildLocationRequest(draft, "14 Broad Street, Lagos, Nigeria"),
    ).toEqual({
      location: { provider_reference: "google:ChIJBroadStreetLagos" },
    });
  });

  it("stores an adjusted pin as unverified manual coordinates", () => {
    const draft = {
      ...emptyLocationDraft,
      address_line_1: "14 Broad Street",
      locality: "Lagos",
      country_code: "NG",
      latitude: "6.450000",
      longitude: "3.390000",
    };
    expect(buildLocationRequest(draft, "14 Broad Street, Lagos")).toEqual({
      address: "14 Broad Street, Lagos",
      location: {
        address_components: {
          address_line_1: "14 Broad Street",
          locality: "Lagos",
          country_code: "NG",
        },
        coordinates: { latitude: 6.45, longitude: 3.39 },
      },
    });
  });

  it("records the typed address as the street line for manual entries", () => {
    expect(
      buildLocationRequest(
        { ...emptyLocationDraft, locality: "Lagos", country_code: "NG" },
        "12 Marina Road, Lagos",
      ),
    ).toEqual({
      address: "12 Marina Road, Lagos",
      location: {
        address_components: {
          address_line_1: "12 Marina Road, Lagos",
          locality: "Lagos",
          country_code: "NG",
        },
      },
    });
  });

  it("keeps a saved HERE result unchanged unless the address selection changes", () => {
    const saved = {
      formatted_address: "14 Broad Street, Lagos, Nigeria",
      address_components: {
        address_line_1: "14 Broad Street",
        locality: "Lagos",
        country_code: "NG",
      },
      coordinates: { latitude: 6.45, longitude: 3.39 },
      verification_status: "verified" as const,
      source: "here",
      resolved_at: "2026-12-09T00:00:00Z",
      provider_reference: "here:af:streetsection:abc",
    };
    expect(
      buildLocationRequest(locationDraftFrom(saved), saved.formatted_address, {
        location: saved,
        formattedAddress: saved.formatted_address,
      }),
    ).toEqual({});
    expect(
      buildLocationRequest(locationDraftFrom(saved), "Updated manual address", {
        location: saved,
        formattedAddress: saved.formatted_address,
      }),
    ).toEqual({ address: "Updated manual address", location: null });
  });

  it("clears stale structured data when a user replaces only the formatted address", () => {
    const saved = {
      formatted_address: "12 Marina Road, Lagos, NG",
      address_components: {
        address_line_1: "12 Marina Road",
        locality: "Lagos",
      },
      coordinates: { latitude: 6.4, longitude: 3.3 },
      verification_status: "unverified" as const,
      source: "manual",
      resolved_at: null,
      provider_reference: null,
    };
    expect(
      buildLocationRequest(locationDraftFrom(saved), "New address text", {
        location: saved,
        formattedAddress: saved.formatted_address,
      }),
    ).toEqual({ address: "New address text", location: null });
  });

  it("requires valid two-letter country codes", () => {
    expect(
      buildManualLocation({ ...emptyLocationDraft, country_code: "Nigeria" })
        .countryError,
    ).toBe("Enter a two-letter ISO country code, such as NG.");
    expect(
      buildManualLocation({ ...emptyLocationDraft, country_code: "ng" })
        .location?.address_components,
    ).toEqual({ country_code: "NG" });
  });
});
