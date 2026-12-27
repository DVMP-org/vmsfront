import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PlaceDirectory } from "./PlaceDirectory";
import type { Place } from "./api";

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  tree: vi.fn(),
  create: vi.fn(),
  catalog: vi.fn(),
}));

vi.mock("./api", () => ({
  placeKinds: {
    building: "Building",
    unit: "Unit",
    room: "Room",
    space: "Space",
  },
  placesApi: {
    list: mocks.list,
    tree: mocks.tree,
    create: mocks.create,
  },
}));

vi.mock("@/features/context/api", () => ({
  contextApi: { catalog: mocks.catalog },
}));

vi.mock("@/features/context/use-site-access", () => ({
  useSiteAccess: () => ({
    allowed: () => true,
    contextKey: "org:harbour:site-harbour",
    workspace: {
      data: { effective_use_case: "residential", modules: [] },
      isPending: false,
      isError: false,
      isSuccess: true,
    },
  }),
}));

vi.mock("@/store/app-store", () => {
  const state = {
    selectedSite: { id: "site-harbour", name: "Harbour Court" },
  };
  const useAppStore = (selector: (value: typeof state) => unknown) =>
    selector(state);
  return { useAppStore };
});

vi.mock("@/features/files/queries", () => ({
  useAttachmentSummaries: () => ({ data: {} }),
}));

vi.mock("@/features/location/LocationFields", () => ({
  LocationFields: () => <div data-testid="location-fields" />,
}));

vi.mock("./PlaceLeaseOfferFields", () => ({
  PlaceLeaseOfferFields: () => <div data-testid="lease-fields" />,
  placeLeaseFieldControlIds: {},
}));

const place: Place = {
  id: "place-harbour",
  site_id: "site-harbour",
  parent_id: null,
  name: "Harbour Court",
  kind: "building",
  building_type: null,
  description: null,
  address:
    "19 Marina Road, Lagos Island, Lagos, Nigeria — long enough to clip without an ellipsis",
  leaseable: false,
  lease_rent_amount: null,
  lease_currency: "NGN",
  lease_rent_cadence: null,
  lease_deposit_amount: null,
  lease_notice_days: 30,
  lease_term_months: null,
  lease_document_ids: [],
  lease_folder_ids: [],
  is_active: true,
  updated_at: "",
};

function renderDirectory() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <PlaceDirectory />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  mocks.list.mockReset().mockResolvedValue({
    items: [place],
    total: 1,
    page: 1,
    page_size: 20,
  });
  mocks.tree.mockReset().mockResolvedValue([]);
  mocks.create.mockReset().mockResolvedValue(place);
  mocks.catalog.mockReset().mockResolvedValue({
    building_types: [],
    module_groups: [],
    specialist_groups: [],
    use_cases: [],
  });
});

describe("PlaceDirectory", () => {
  it("keeps the Add Place actions in a pinned footer outside the scrolling form", async () => {
    renderDirectory();
    fireEvent.click(await screen.findByRole("button", { name: "Add Place" }));

    const dialog = await screen.findByRole("dialog", { name: "Add a Place" });
    const submit = within(dialog).getByRole("button", { name: "Add Place" });
    const cancel = within(dialog).getByRole("button", { name: "Cancel" });
    const form = dialog.querySelector("form");

    expect(form).not.toBeNull();
    expect(submit.getAttribute("form")).toBe(form?.id);
    expect(submit.closest("form")).toBeNull();
    expect(cancel.closest("form")).toBeNull();
    expect(submit).toBeDisabled();
    expect(cancel.closest("footer")).not.toBeNull();
  });

  it("uses parent-building copy that matches the option shown in the select", async () => {
    renderDirectory();
    fireEvent.click(await screen.findByRole("button", { name: "Add Place" }));
    const dialog = await screen.findByRole("dialog", { name: "Add a Place" });

    const parent = within(dialog).getByLabelText("Within a building");
    expect(parent).toHaveValue("");
    expect(
      within(parent as HTMLSelectElement).getByRole("option", {
        name: "No building — top level of this Site",
      }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        /Leave it as No building for a top-level Place/,
      ),
    ).toBeInTheDocument();
    expect(within(dialog).queryByText(/leave this blank/i)).toBeNull();
  });

  it("renders a long address with an ellipsis and the full value in a title", async () => {
    renderDirectory();
    await screen.findByRole("table", { name: "Site place inventory" });
    const address = screen.getByTitle(place.address);
    expect(address).toHaveClass("truncate");
    expect(address).toHaveTextContent(place.address);
  });

  it("submits the Add Place form from the footer button", async () => {
    renderDirectory();
    fireEvent.click(await screen.findByRole("button", { name: "Add Place" }));
    const dialog = await screen.findByRole("dialog", { name: "Add a Place" });

    fireEvent.change(within(dialog).getByLabelText(/Place name/), {
      target: { value: "Riverside Warehouse" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Add Place" }));
    await waitFor(() =>
      expect(mocks.create).toHaveBeenCalledWith(
        expect.objectContaining({
          site_id: "site-harbour",
          name: "Riverside Warehouse",
        }),
      ),
    );
  });
});
