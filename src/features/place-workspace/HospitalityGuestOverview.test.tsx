import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { HospitalityGuestOverview } from "./HospitalityGuestOverview";

const mocks = vi.hoisted(() => ({
  context: vi.fn(),
  announcements: vi.fn(),
  invitations: vi.fn(),
}));

vi.mock("./PlaceWorkspaceShell", () => ({
  usePlaceWorkspace: mocks.context,
}));
vi.mock("./api", () => ({
  placeWorkspaceApi: { announcements: mocks.announcements },
}));
vi.mock("@/features/access-journey/api", () => ({
  accessJourneyApi: { list: mocks.invitations },
}));
vi.mock("@/features/guest-stay/GuestStayDashboard", () => ({
  GuestStayDashboard: () => <div>Stay dashboard</div>,
}));

function mount() {
  return render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <HospitalityGuestOverview />
    </QueryClientProvider>,
  );
}

function baseContext(overrides: Record<string, unknown> = {}) {
  return {
    place: {
      id: "room-1",
      name: "Room 101",
      site_id: "site",
      site_name: "Hotel",
    },
    party: { id: "party-1" },
    effective_use_case: "hospitality",
    modules: [
      "hospitality",
      "access_control",
      "communication",
      "billing",
      "maintenance",
    ],
    guest_access_expired: false,
    site_timezone: "Africa/Lagos",
    is_place_admin: false,
    site_id: "site",
    ...overrides,
  };
}

describe("HospitalityGuestOverview", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.context.mockReturnValue(baseContext());
    mocks.announcements.mockResolvedValue([
      {
        id: "notice-1",
        title: "Breakfast is served until 10:00",
        priority: "normal",
        published_at: "2026-12-27T08:00:00Z",
      },
    ]);
    mocks.invitations.mockResolvedValue({ items: [] });
  });

  it("renders and queries only module-enabled stay sections", async () => {
    mount();

    expect(await screen.findByText("Stay dashboard")).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "During your stay" }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: /^Invite a guest/ })).toBeVisible();
    expect(screen.getByRole("link", { name: /^View your bill/ })).toBeVisible();
    expect(
      screen.getByRole("link", { name: /^Report a room issue/ }),
    ).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Hotel announcements" }),
    ).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Your guest invitations" }),
    ).toBeVisible();
    expect(mocks.announcements).toHaveBeenCalledWith("room-1");
    expect(mocks.invitations).toHaveBeenCalledWith("room-1");
  });

  it("skips disabled dashboard queries, sections and actions", async () => {
    mocks.context.mockReturnValue(baseContext({ modules: ["hospitality"] }));
    mount();

    expect(await screen.findByText("Stay dashboard")).toBeVisible();
    expect(
      screen.queryByRole("heading", { name: "During your stay" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Hotel announcements" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Your guest invitations" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /^Invite a guest/ }),
    ).not.toBeInTheDocument();
    expect(mocks.announcements).not.toHaveBeenCalled();
    expect(mocks.invitations).not.toHaveBeenCalled();
  });

  it("keeps expired guest access limited to the stay dashboard", async () => {
    mocks.context.mockReturnValue(baseContext({ guest_access_expired: true }));
    mount();

    expect(await screen.findByText("Stay dashboard")).toBeVisible();
    expect(
      screen.queryByRole("heading", { name: "Hotel announcements" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Your guest invitations" }),
    ).not.toBeInTheDocument();
    expect(mocks.announcements).not.toHaveBeenCalled();
    expect(mocks.invitations).not.toHaveBeenCalled();
  });
});
