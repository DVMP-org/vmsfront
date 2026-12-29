import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { VisitorsSection } from "./VisitorsSection";
import {
  accessJourneyApi,
  type VisitAuthorization,
} from "@/features/access-journey/api";

const mocks = vi.hoisted(() => ({ list: vi.fn(), syncToUrl: vi.fn() }));

vi.mock("./PlaceWorkspaceShell", () => ({
  usePlaceWorkspace: () => ({
    place: { id: "place-1", name: "Apartment A1" },
    party: { id: "party-1", display_name: "Alex Morgan" },
  }),
}));
vi.mock("@/hooks/use-media-query", () => ({ useMediaQuery: () => true }));
vi.mock("@/hooks/use-url-query-sync", () => ({
  useUrlQuerySync: ({
    config,
  }: {
    config: Record<string, { defaultValue: unknown }>;
  }) => ({
    initializeFromUrl: (key: string) => config[key]?.defaultValue,
    syncToUrl: mocks.syncToUrl,
    searchParams: new URLSearchParams(),
  }),
}));
vi.mock("@/features/access-journey/api", async () => {
  const actual = await vi.importActual<
    typeof import("@/features/access-journey/api")
  >("@/features/access-journey/api");
  return {
    ...actual,
    accessJourneyApi: {
      ...actual.accessJourneyApi,
      list: mocks.list,
      cancel: vi.fn(),
    },
  };
});

const expected = {
  id: "invite-current",
  host_party_id: "party-1",
  destination_place_id: "place-1",
  code: "VISIT-CURRENT",
  qr_code_url: null,
  status: "ready",
  valid_from: new Date(Date.now() + 3_600_000).toISOString(),
  valid_to: new Date(Date.now() + 7_200_000).toISOString(),
  max_uses: 1,
  uses_count: 0,
  purpose: "Delivery",
  additional_information: null,
  requested_at: "2026-12-10T10:00:00Z",
  decided_at: null,
  host_party: { display_name: "Alex Morgan" },
  guests: [
    {
      id: "guest-current",
      party_id: "visitor-current",
      display_name_snapshot: "Sam Expected",
      email_snapshot: null,
      phone_snapshot: null,
      suffix: "001",
      state: "not_checked_in",
      has_checked_in: false,
    },
  ],
} satisfies VisitAuthorization;
const history = {
  ...expected,
  id: "invite-history",
  code: "VISIT-HISTORY",
  status: "cancelled",
  valid_from: "2026-12-09T10:00:00Z",
  valid_to: "2026-12-09T12:00:00Z",
  guests: [
    {
      ...expected.guests[0],
      id: "guest-history",
      display_name_snapshot: "Pat History",
    },
  ],
} satisfies VisitAuthorization;

describe("VisitorsSection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.list.mockResolvedValue({ items: [expected, history], total: 2 });
  });

  it("keeps loaded visitors visible when a refresh fails and retries", async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={client}>
        <VisitorsSection />
      </QueryClientProvider>,
    );

    expect(await screen.findAllByText("Sam Expected")).not.toHaveLength(0);
    mocks.list.mockRejectedValueOnce(
      new Error("Visitors are temporarily unavailable"),
    );
    await act(async () => {
      await client
        .refetchQueries({
          queryKey: ["workspace", "visit-authorizations", "place-1", "party-1"],
        })
        .catch(() => undefined);
    });

    expect(
      await screen.findByText("Showing the latest available visitors"),
    ).toBeVisible();
    const visitorsTable = screen.getByRole("region", { name: "Visitors" });
    expect(visitorsTable).toBeVisible();
    expect(within(visitorsTable).getByText("Sam Expected")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(mocks.list).toHaveBeenCalledTimes(3));
    expect(screen.getByRole("region", { name: "Visitors" })).toBeVisible();
    expect(
      within(screen.getByRole("region", { name: "Visitors" })).getByText(
        "Sam Expected",
      ),
    ).toBeVisible();
  });

  it("shows expected visitors by default and all visitor records in All", async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={client}>
        <VisitorsSection />
      </QueryClientProvider>,
    );

    expect((await screen.findAllByText("Sam Expected")).length).toBeGreaterThan(
      0,
    );
    expect(screen.queryAllByText("Pat History")).toHaveLength(0);
    fireEvent.click(screen.getByRole("tab", { name: "All (2)" }));
    expect((await screen.findAllByText("Pat History")).length).toBeGreaterThan(
      0,
    );
  });
});
