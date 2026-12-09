import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ProfilePage } from "./ProfilePage";

const mocks = vi.hoisted(() => ({
  update: vi.fn(),
  autocomplete: vi.fn(),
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
  locationApi: { autocomplete: mocks.autocomplete },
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
        result_type: "houseNumber",
      },
    ]);
  });

  it("saves the selected HERE result through the shared profile endpoint", async () => {
    mountProfile();
    fireEvent.change(screen.getByLabelText("Find an address"), {
      target: { value: "14 Broad Street" },
    });
    const suggestion = await screen.findByRole("option", {
      name: /14 Broad Street, Lagos, Nigeria/,
    });
    fireEvent.click(suggestion);
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() =>
      expect(mocks.update).toHaveBeenCalledWith(
        expect.objectContaining({
          address: "14 Broad Street, Lagos, Nigeria",
          location: {
            provider_reference: "here:af:streetsection:profile-test",
          },
        }),
      ),
    );
  });

  it("replaces a selected HERE result with manually edited address details", async () => {
    mountProfile();
    fireEvent.change(screen.getByLabelText("Find an address"), {
      target: { value: "14 Broad Street" },
    });
    const suggestion = await screen.findByRole("option", {
      name: /14 Broad Street, Lagos, Nigeria/,
    });
    fireEvent.click(suggestion);
    fireEvent.change(screen.getByLabelText("Street or landmark"), {
      target: { value: "16 Broad Street" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() =>
      expect(mocks.update).toHaveBeenCalledWith(
        expect.objectContaining({
          location: {
            address_components: { address_line_1: "16 Broad Street" },
          },
        }),
      ),
    );
    expect(mocks.update.mock.calls[0][0].location).not.toHaveProperty(
      "provider_reference",
    );
    expect(mocks.update.mock.calls[0][0]).not.toHaveProperty("address");
  });
});
