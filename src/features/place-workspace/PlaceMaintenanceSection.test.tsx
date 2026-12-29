import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PlaceMaintenanceSection } from "./PlaceMaintenanceSection";

vi.mock("next/navigation", () => ({
  usePathname: () => "/workspace/unit/maintenance",
  useSearchParams: () => new URLSearchParams(window.location.search),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const m = vi.hoisted(() => ({
  context: {} as any,
  maintenance: vi.fn(),
  request: vi.fn(),
}));

vi.mock("./PlaceWorkspaceShell", () => ({
  usePlaceWorkspace: () => m.context,
}));

vi.mock("./api", () => ({
  placeWorkspaceApi: {
    maintenance: m.maintenance,
    requestMaintenance: m.request,
  },
}));

beforeEach(() => {
  vi.resetAllMocks();
  window.history.replaceState({}, "", "/workspace/unit/maintenance");
  m.context = {
    place: { id: "unit", name: "APT 01", site_name: "Cadwell Close" },
    maintenance_categories: ["plumbing", "other"],
    site_timezone: "Africa/Lagos",
  };
  m.maintenance.mockResolvedValue({ items: [], total: 0 });
  m.request.mockResolvedValue({ id: "request" });
});

function mount() {
  return render(
    <QueryClientProvider
      client={
        new QueryClient({
          defaultOptions: {
            queries: { retry: false },
            mutations: { retry: false },
          },
        })
      }
    >
      <PlaceMaintenanceSection />
    </QueryClientProvider>,
  );
}

describe("PlaceMaintenanceSection", () => {
  it("opens a request in the details drawer below xl", async () => {
    m.maintenance.mockResolvedValue({
      items: [
        {
          id: "request-1",
          title: "Kitchen tap leaking",
          description: "Water pools under the sink cabinet.",
          category: "plumbing",
          priority: "high",
          status: "assigned",
          created_at: "2026-11-01T09:00:00Z",
        },
      ],
      total: 1,
    });

    mount();
    fireEvent.click(
      await screen.findByRole("button", { name: "Kitchen tap leaking" }),
    );

    const drawer = await screen.findByRole("dialog", {
      name: "Maintenance request",
    });
    expect(
      within(drawer).getByText("Water pools under the sink cabinet."),
    ).toBeVisible();
    expect(within(drawer).getByText(/Current status · Assigned/)).toBeVisible();
  });

  it("submits a maintenance request for the current Place", async () => {
    mount();
    fireEvent.click(screen.getByRole("button", { name: /Report an issue/ }));
    fireEvent.change(screen.getByRole("textbox", { name: /Title/ }), {
      target: { value: "Kitchen leak" },
    });
    fireEvent.change(
      screen.getByRole("textbox", { name: /Describe the issue/ }),
      { target: { value: "The kitchen tap is leaking continuously." } },
    );
    fireEvent.click(screen.getByRole("button", { name: "Submit request" }));

    await waitFor(() =>
      expect(m.request).toHaveBeenCalledWith(
        "unit",
        expect.objectContaining({
          title: "Kitchen leak",
          category: "plumbing",
        }),
      ),
    );
  });
});
