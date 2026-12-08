import { describe, expect, it } from "vitest";
import {
  buildManualLocation,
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
        address_components: { address_line_1: "12 Marina Road", locality: "Lagos" },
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
});
