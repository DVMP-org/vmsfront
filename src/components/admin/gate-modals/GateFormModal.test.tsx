import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { GateFormModal } from "./GateFormModal";

const mocks = vi.hoisted(() => ({
  createGate: vi.fn(),
  updateGate: vi.fn(),
  listPlaces: vi.fn(),
}));

vi.mock("@/hooks/use-admin-gates", () => ({
  useCreateGate: () => ({ mutateAsync: mocks.createGate, isPending: false }),
  useUpdateGate: () => ({ mutateAsync: mocks.updateGate, isPending: false }),
}));

vi.mock("@/store/app-store", () => ({
  useAppStore: (
    selector: (state: {
      selectedSite: { id: string; name: string };
    }) => unknown,
  ) => selector({ selectedSite: { id: "site-1", name: "Harbour" } }),
}));

vi.mock("@/features/places/api", () => ({
  placesApi: { list: mocks.listPlaces },
}));

function mount() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <GateFormModal isOpen onClose={() => {}} />
    </QueryClientProvider>,
  );
}

describe("gate form", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.createGate.mockResolvedValue({});
    mocks.listPlaces.mockResolvedValue({
      items: [
        { id: "place-1", name: "Block A" },
        { id: "place-2", name: "Block B" },
      ],
      total: 2,
      page: 1,
      page_size: 100,
    });
  });

  it("offers the whole Site and active Places as checkpoint locations", async () => {
    mount();
    const place = await screen.findByRole("combobox", { name: /Place/i });
    expect(place).not.toBeDisabled();
    expect(mocks.listPlaces).toHaveBeenCalledWith(
      expect.objectContaining({ site_id: "site-1", is_active: true }),
    );
    expect(
      screen.getByText("Whole site — no specific place"),
    ).toBeInTheDocument();
  });

  it("submits the chosen Place with the checkpoint", async () => {
    mount();
    fireEvent.change(screen.getByRole("textbox", { name: /Gate name/i }), {
      target: { value: "Block A door" },
    });

    const place = await screen.findByRole("combobox", { name: /Place/i });
    fireEvent.mouseDown(place);
    fireEvent.click(await screen.findByText("Block A"));

    fireEvent.click(screen.getByRole("button", { name: "Create gate" }));

    await waitFor(() =>
      expect(mocks.createGate).toHaveBeenCalledWith(
        expect.objectContaining({ site_id: "site-1", place_id: "place-1" }),
      ),
    );
  });

  it("keeps a perimeter gate on the whole Site", async () => {
    mount();
    fireEvent.change(screen.getByRole("textbox", { name: /Gate name/i }), {
      target: { value: "Reception" },
    });
    fireEvent.click(await screen.findByRole("button", { name: "Create gate" }));

    await waitFor(() =>
      expect(mocks.createGate).toHaveBeenCalledWith(
        expect.objectContaining({ site_id: "site-1", place_id: null }),
      ),
    );
  });
});
