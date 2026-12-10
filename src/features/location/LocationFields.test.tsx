import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { LocationFields } from "./LocationFields";
import {
    emptyLocationDraft,
    type LocationDraft,
    type LocationResponse,
} from "./location";

const autocomplete = vi.fn();
const resolve = vi.fn();

vi.mock("./api", () => ({
    locationApi: {
        autocomplete: (...args: unknown[]) => autocomplete(...args),
        resolve: (...args: unknown[]) => resolve(...args),
    },
}));

vi.mock("./AddressMap", () => ({
    AddressMap: ({
        latitude,
        longitude,
        onPick,
    }: {
        latitude: number | null;
        longitude: number | null;
        onPick: (latitude: number, longitude: number) => void;
    }) => (
        <div data-testid="address-map">
            <span>
                {latitude}, {longitude}
            </span>
            <button type="button" onClick={() => onPick(6.5, 3.4)}>
                Move pin
            </button>
        </div>
    ),
}));

const suggestion = {
    provider_reference: "google:ChIJBroadStreetLagos",
    formatted_address: "14 Broad Street, Lagos, Nigeria",
    main_text: "14 Broad Street",
    secondary_text: "Lagos, Nigeria",
    result_type: "street_address",
    provider: "google",
};

const resolved: LocationResponse = {
    formatted_address: "14 Broad Street, Lagos, Nigeria",
    address_components: {
        address_line_1: "14 Broad Street",
        locality: "Lagos",
        country_code: "NG",
    },
    coordinates: { latitude: 6.45, longitude: 3.39 },
    verification_status: "verified",
    source: "google",
    resolved_at: "2026-12-09T00:00:00Z",
    provider_reference: "google:ChIJBroadStreetLagos",
};

function Harness({
    existingLocation,
    initialAddress = "",
    onDraft,
}: {
    existingLocation?: LocationResponse | null;
    initialAddress?: string;
    onDraft?: (draft: LocationDraft) => void;
}) {
    const [draft, setDraft] = useState<LocationDraft>(emptyLocationDraft);
    const [address, setAddress] = useState(initialAddress);
    return (
        <LocationFields
            idPrefix="test-location"
            value={draft}
            onChange={(next) => {
                setDraft(next);
                onDraft?.(next);
            }}
            formattedAddress={address}
            onFormattedAddressChange={setAddress}
            existingLocation={existingLocation}
        />
    );
}

describe("location editor", () => {
    it("places a selected suggestion on the map and fills its components", async () => {
        autocomplete.mockResolvedValue([suggestion]);
        resolve.mockResolvedValue(resolved);
        const drafts: LocationDraft[] = [];
        render(<Harness onDraft={(draft) => drafts.push(draft)} />);

        fireEvent.change(screen.getByLabelText("Address"), {
            target: { value: "14 Broad" },
        });
        const option = await screen.findByRole("option", {
            name: /14 Broad Street/,
        });
        expect(autocomplete).toHaveBeenCalledWith("14 Broad");
        expect(screen.getByText("Powered by Google")).toBeInTheDocument();

        fireEvent.click(option);

        await waitFor(() =>
            expect(screen.getByLabelText("Address")).toHaveValue(
                "14 Broad Street, Lagos, Nigeria",
            ),
        );
        expect(resolve).toHaveBeenCalledWith("google:ChIJBroadStreetLagos");
        expect(drafts.at(-1)).toMatchObject({
            provider_reference: "google:ChIJBroadStreetLagos",
            locality: "Lagos",
            latitude: "6.45",
            longitude: "3.39",
        });
        expect(screen.getByTestId("address-map")).toHaveTextContent("6.45, 3.39");
    });

    it("treats a moved pin as a manual location", () => {
        const drafts: LocationDraft[] = [];
        render(<Harness onDraft={(draft) => drafts.push(draft)} />);

        fireEvent.click(screen.getByRole("button", { name: "Move pin" }));

        expect(drafts.at(-1)).toMatchObject({
            latitude: "6.500000",
            longitude: "3.400000",
            provider_reference: "",
        });
        expect(screen.getByTestId("address-map")).toHaveTextContent("6.5, 3.4");
    });

    it("shows the address details by default without coordinate inputs", () => {
    render(<Harness />);

    const summary = screen.getByText("More address details");
    expect(summary.closest("details")).toHaveAttribute("open");
    expect(screen.getByLabelText("City or locality")).toBeInTheDocument();
    expect(screen.queryByLabelText("Latitude")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Longitude")).not.toBeInTheDocument();
  });

  it("names the provider that verified a saved address", () => {
        render(
            <Harness
                existingLocation={resolved}
                initialAddress={resolved.formatted_address}
            />,
        );

        expect(screen.getAllByText(/Verified by Google/).length).toBeGreaterThan(0);
    });
});
