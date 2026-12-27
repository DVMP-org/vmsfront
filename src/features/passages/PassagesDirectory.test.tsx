import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { checkpointsApi } from "@/features/checkpoints/api";
import { placesApi } from "@/features/places/api";
import { PassagesDirectory } from "./PassagesDirectory";

const mocks = vi.hoisted(() => ({
  gates: vi.fn(),
  replace: vi.fn(),
  searchParams: new URLSearchParams(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace }),
  usePathname: () => "/admin/access/passages",
  useSearchParams: () => mocks.searchParams,
}));

vi.mock("@/store/app-store", () => ({
  useAppStore: (selector: (state: unknown) => unknown) =>
    selector({
      selectedSite: { id: "site-1", name: "Harbour Campus" },
    }),
}));
vi.mock("@/hooks/use-admin-gates", () => ({
  useAdminGates: () => ({
    data: {
      items: [{ id: "gate-1", name: "Main entrance", place_id: "site-1" }],
    },
  }),
}));
vi.mock("@/features/places/api", async () => {
  const actual = await vi.importActual<typeof import("@/features/places/api")>(
    "@/features/places/api",
  );
  return { ...actual, placesApi: { ...actual.placesApi, tree: vi.fn() } };
});
vi.mock("@/features/checkpoints/api", async () => {
  const actual = await vi.importActual<
    typeof import("@/features/checkpoints/api")
  >("@/features/checkpoints/api");
  return {
    ...actual,
    checkpointsApi: {
      accessEvents: vi.fn(),
      presence: vi.fn(),
      gates: mocks.gates,
    },
  };
});

const event = {
  id: "event-1",
  subject_type: "party" as const,
  person_name: "Ada Okafor",
  place_id: "site-1",
  place_name: "Harbour Campus",
  gate_id: "gate-1",
  gate_name: "Main entrance",
  direction: "entry" as const,
  outcome: "allowed",
  reason_code: "authorization_valid",
  state_before: "not_checked_in",
  state_after: "checked_in",
  credential_type: "permanent_code",
  credential_reference: "permanent_code",
  occurred_at: "2026-11-09T08:00:00Z",
};

function mount() {
  return render(
    <QueryClientProvider
      client={
        new QueryClient({
          defaultOptions: { queries: { retry: false } },
        })
      }
    >
      <PassagesDirectory />
    </QueryClientProvider>,
  );
}

describe("PassagesDirectory", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.gates.mockResolvedValue({
      items: [{ id: "gate-1", name: "Main entrance" }],
    });
    vi.mocked(placesApi.tree).mockResolvedValue([]);
    vi.mocked(checkpointsApi.accessEvents).mockResolvedValue({
      items: [event],
      page: 1,
      page_size: 20,
      total: 1,
      total_pages: 1,
    });
    vi.mocked(checkpointsApi.presence).mockResolvedValue({
      items: [],
      total: 2,
    });
  });

  it("renders unified identity, movement, state and current presence", async () => {
    mount();

    expect((await screen.findAllByText("Ada Okafor")).length).toBeGreaterThan(
      0,
    );
    expect(screen.getByText("Currently on site")).toBeVisible();
    expect(screen.getByText("2")).toBeVisible();
    expect(screen.getByText(/checked in/i)).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Movement logs" }),
    ).toBeVisible();
  });

  it("shows Site employees in presence and filter options", async () => {
    vi.mocked(checkpointsApi.presence).mockResolvedValue({
      items: [
        {
          subject_type: "site_employee",
          site_employee_id: "employee-1",
          person_name: "Gate Guard",
          place_id: "site-1",
          place_name: "Harbour Campus",
          gate_id: "gate-1",
          gate_name: "Main entrance",
          state: "checked_in",
          since: "2026-11-09T08:00:00Z",
        },
      ],
      total: 1,
    });
    mount();
    expect(await screen.findByText("Gate Guard")).toBeVisible();
    expect(screen.getAllByText(/Site employee/).length).toBeGreaterThan(0);
    expect(
      screen.getByRole("option", { name: "Site employees" }),
    ).toBeInTheDocument();
  });

  it("expands only the clicked movement row, not every scan in the group", async () => {
    vi.mocked(checkpointsApi.accessEvents).mockResolvedValue({
      items: [
        {
          ...event,
          id: "event-1",
          visit_authorization_id: "invite-1",
          visit_guest_id: "guest-1",
          person_name: "Ada Okafor",
          occurred_at: "2026-11-09T08:00:00Z",
        },
        {
          ...event,
          id: "event-2",
          visit_authorization_id: "invite-1",
          visit_guest_id: "guest-1",
          person_name: "Ada Okafor",
          gate_name: "Gate 2",
          occurred_at: "2026-11-09T09:00:00Z",
        },
      ],
      page: 1,
      page_size: 20,
      total: 2,
      total_pages: 1,
    });
    mount();

    const expanders = await screen.findAllByRole("button", {
      name: /Expand movement progress/i,
    });
    fireEvent.click(expanders[0]);

    expect(screen.getAllByText(/Movement progress/)).toHaveLength(1);
  });

  it("opens event details and sends collection search to the server", async () => {
    mount();
    fireEvent.click(
      await screen.findByRole("button", {
        name: "View movement details for Ada Okafor",
      }),
    );
    expect(
      await screen.findByRole("dialog", { name: "Movement details" }),
    ).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Movement record" }),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "View full details" }),
    ).toHaveAttribute("href", "/admin/passages/event-1");
    fireEvent.change(
      await screen.findByPlaceholderText(
        "Search name, credential or checkpoint",
      ),
      { target: { value: "Ada" } },
    );
    fireEvent.click(screen.getByRole("button", { name: "Search" }));

    await waitFor(() =>
      expect(checkpointsApi.accessEvents).toHaveBeenLastCalledWith(
        expect.objectContaining({
          search: "Ada",
          page: 1,
          page_size: 20,
        }),
      ),
    );
  });

  it("keeps the decision columns visible and clears active filters together", async () => {
    mount();
    await screen.findByText("Ada Okafor");
    const table = await screen.findByRole("table");
    expect(table).toHaveTextContent("Ada Okafor");
    expect(table).toHaveTextContent("Main entrance");
    expect(table).toHaveTextContent("Check in");
    expect(table).toHaveTextContent("Granted");
    expect(
      screen.queryByRole("columnheader", { name: "Credential" }),
    ).toBeNull();

    fireEvent.change(screen.getByRole("combobox", { name: "Person type" }), {
      target: { value: "party" },
    });
    expect(screen.getByText("1 active")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Remove Person: Party filter" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
    expect(screen.getByRole("combobox", { name: "Person type" })).toHaveValue(
      "",
    );
    expect(screen.queryByRole("button", { name: "Clear all" })).toBeNull();
  });

  it("removes one applied filter without clearing the others", async () => {
    mount();
    await screen.findByText("Ada Okafor");
    fireEvent.change(screen.getByRole("combobox", { name: "Person type" }), {
      target: { value: "party" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Result" }), {
      target: { value: "denied" },
    });

    fireEvent.click(
      screen.getByRole("button", { name: "Remove Person: Party filter" }),
    );

    expect(screen.getByRole("combobox", { name: "Person type" })).toHaveValue(
      "",
    );
    expect(screen.getByRole("combobox", { name: "Result" })).toHaveValue(
      "denied",
    );
    expect(
      screen.getByRole("button", { name: "Remove Result: Denied filter" }),
    ).toBeInTheDocument();
  });
});
