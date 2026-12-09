import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ProfilePage } from "./ProfilePage";

const mocks = vi.hoisted(() => ({
  update: vi.fn(),
  autocomplete: vi.fn(),
  resolve: vi.fn(),
}));

vi.mock("@/hooks/use-profile", () => ({
  useAdminProfileDetails: () => ({
    data: {
      user: {
        id: "user-profile-e2e",
        first_name: "Ada",
        last_name: "Okafor",
        email: "ada@example.test",
        phone: null,
        address: null,
        location: null,
        avatar_url: null,
      },
      role: { name: "Administrator" },
    },
    isPending: false,
    isError: false,
  }),
  useResidentProfileDetails: () => ({
    data: null,
    isPending: false,
    isError: false,
  }),
}));

vi.mock("@/features/profile/api", () => ({
  profileApi: {
    update: mocks.update,
    uploadAvatar: vi.fn(),
  },
}));

vi.mock("@/features/location/api", () => ({
  locationApi: { autocomplete: mocks.autocomplete, resolve: mocks.resolve },
}));

function mountProfile() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <ProfilePage audience="admin" />
    </QueryClientProvider>,
  );
}

describe("profile location editing", () => {
  beforeEach(() => {
    mocks.update.mockReset();
    mocks.update.mockImplementation(async (body) => ({
      id: "user-profile-e2e",
      first_name: "Ada",
      last_name: "Okafor",
      email: "ada@example.test",
      phone: null,
      address: body.address,
      location: null,
      avatar_url: null,
    }));
    mocks.autocomplete.mockReset();
    mocks.autocomplete.mockResolvedValue([
      {
        provider_reference: "here:af:streetsection:profile-test",
        formatted_address: "14 Broad Street, Lagos, Nigeria",
        main_text: "14 Broad Street",
        secondary_text: "Lagos, Nigeria",
        result_type: "houseNumber",
        provider: "here",
      },
    ]);
    mocks.resolve.mockReset();
    mocks.resolve.mockResolvedValue({
      formatted_address: "14 Broad Street, Lagos, Nigeria",
      address_components: {
        address_line_1: "14 Broad Street",
        locality: "Lagos",
        country_code: "NG",
      },
      coordinates: { latitude: 6.45, longitude: 3.39 },
      verification_status: "verified",
      source: "here",
      resolved_at: "2026-12-09T00:00:00Z",
      provider_reference: "here:af:streetsection:profile-test",
    });
  });

  it("saves the selected HERE result through the shared profile endpoint", async () => {
    mountProfile();
    fireEvent.change(screen.getByLabelText("Address"), {
      target: { value: "14 Broad Street" },
    });
    const suggestion = await screen.findByRole("option", {
      name: /14 Broad Street/,
    });
    fireEvent.click(suggestion);
    await waitFor(() =>
      expect(screen.getByLabelText("Address")).toHaveValue(
        "14 Broad Street, Lagos, Nigeria",
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() =>
      expect(mocks.update).toHaveBeenCalledWith(
        expect.objectContaining({
          location: {
            provider_reference: "here:af:streetsection:profile-test",
          },
        }),
      ),
    );
    // The server writes the provider's own formatted address.
    expect(mocks.update.mock.calls[0][0]).not.toHaveProperty("address");
  });

  it("replaces a selected HERE result with manually edited address text", async () => {
    mountProfile();
    fireEvent.change(screen.getByLabelText("Address"), {
      target: { value: "14 Broad Street" },
    });
    const suggestion = await screen.findByRole("option", {
      name: /14 Broad Street/,
    });
    fireEvent.click(suggestion);
    await waitFor(() =>
      expect(screen.getByLabelText("Address")).toHaveValue(
        "14 Broad Street, Lagos, Nigeria",
      ),
    );
    fireEvent.change(screen.getByLabelText("Address"), {
      target: { value: "16 Broad Street" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() =>
      expect(mocks.update).toHaveBeenCalledWith(
        expect.objectContaining({
          address: "16 Broad Street",
          location: {
            address_components: { address_line_1: "16 Broad Street" },
          },
        }),
      ),
    );
    expect(mocks.update.mock.calls[0][0].location).not.toHaveProperty(
      "provider_reference",
    );
  });
});
