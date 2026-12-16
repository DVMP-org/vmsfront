import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PlaceAnnouncementsSection } from "./PlaceAnnouncementsSection";

vi.mock("next/navigation", () => ({
  usePathname: () => "/workspace/unit/announcements",
  useSearchParams: () => new URLSearchParams(window.location.search),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const m = vi.hoisted(() => ({
  context: {} as any,
  announcements: vi.fn(),
}));

vi.mock("./PlaceWorkspaceShell", () => ({
  usePlaceWorkspace: () => m.context,
}));

vi.mock("./api", () => ({
  placeWorkspaceApi: {
    announcements: m.announcements,
  },
}));

beforeEach(() => {
  vi.resetAllMocks();
  window.history.replaceState({}, "", "/workspace/unit/announcements");
  m.context = {
    place: { id: "unit", name: "APT 01", site_name: "Cadwell Close" },
    party: { id: "party", display_name: "Resident" },
    site_timezone: "Africa/Lagos",
  };
  m.announcements.mockResolvedValue([]);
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
      <PlaceAnnouncementsSection />
    </QueryClientProvider>,
  );
}

describe("PlaceAnnouncementsSection", () => {
  it("filters announcements by priority and search", async () => {
    m.announcements.mockResolvedValue([
      {
        id: "announcement-1",
        title: "Water supply maintenance",
        body: "Water will be unavailable between 10:00 and 12:00.",
        priority: "urgent",
        published_at: "2026-11-18T09:00:00Z",
        is_pinned: false,
      },
      {
        id: "announcement-2",
        title: "New gym hours",
        body: "The gym now opens at 05:00.",
        priority: "normal",
        published_at: "2026-11-17T09:00:00Z",
        is_pinned: false,
      },
    ]);

    mount();

    expect(
      (await screen.findAllByText("Water supply maintenance")).length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByText("New gym hours").length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("tab", { name: /Important/ }));
    await waitFor(() =>
      expect(screen.queryByText("New gym hours")).not.toBeInTheDocument(),
    );
    expect(screen.getAllByText("Water supply maintenance").length).toBeGreaterThan(
      0,
    );

    fireEvent.click(screen.getByRole("tab", { name: /All/ }));
    fireEvent.change(
      screen.getByRole("textbox", { name: "Search announcements" }),
      { target: { value: "gym" } },
    );
    await waitFor(() =>
      expect(
        screen.queryByText("Water supply maintenance"),
      ).not.toBeInTheDocument(),
    );
    expect(screen.getAllByText("New gym hours").length).toBeGreaterThan(0);
  });

  it("shows the first-use empty state", async () => {
    mount();
    expect(await screen.findByText("No announcements yet")).toBeVisible();
  });
});
