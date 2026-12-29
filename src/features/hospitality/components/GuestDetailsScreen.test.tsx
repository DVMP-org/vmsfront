import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { GuestDetailsScreen } from "./GuestDetailsScreen";

const activeStay = {
  id: "stay-active",
  site_id: "site-1",
  status: "checked_in" as const,
  planned_check_in: "2027-01-02T15:00:00Z",
  planned_check_out: "2027-01-04T11:00:00Z",
  actual_check_in: "2027-01-02T15:10:00Z",
  actual_check_out: null,
  is_overstay: false,
  notes: "Late arrival noted",
  guests: [
    {
      id: "link-primary",
      role: "primary",
      party: {
        id: "party-1",
        display_name: "Ada Guest",
        email: "ada@example.test",
      },
    },
    {
      id: "link-companion",
      role: "additional",
      party: { id: "party-2", display_name: "Sam Guest" },
    },
  ],
  room_assignments: [
    {
      id: "assignment-1",
      assigned_from: "2027-01-02T15:00:00Z",
      assigned_to: null,
      room: { id: "room-1", name: "Suite 12" },
    },
  ],
};
const previousStay = {
  ...activeStay,
  id: "stay-previous",
  status: "checked_out" as const,
  planned_check_in: "2026-12-02T15:00:00Z",
  planned_check_out: "2026-12-04T11:00:00Z",
  actual_check_in: "2026-12-02T15:10:00Z",
  actual_check_out: "2026-12-04T11:15:00Z",
  notes: null,
  guests: [activeStay.guests[0]],
};
const futureStay = {
  ...activeStay,
  id: "stay-future",
  status: "reserved" as const,
  planned_check_in: "2027-02-02T15:00:00Z",
  planned_check_out: "2027-02-04T11:00:00Z",
  actual_check_in: null,
  room_assignments: [],
};
const guest = {
  party_id: "party-1",
  display_name: "Ada Guest",
  email: "ada@example.test",
  phone: "+234 800 000 0000",
  is_active: true,
  stays_count: 3,
  stay_id: activeStay.id,
  stay_status: "checked_in" as const,
  planned_check_in: activeStay.planned_check_in,
  planned_check_out: activeStay.planned_check_out,
  actual_check_in: activeStay.actual_check_in,
  actual_check_out: null,
  stays: [previousStay, futureStay, activeStay],
};

vi.mock("../queries", () => ({
  useHospitalityGuest: () => ({
    data: guest,
    isPending: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
  }),
  useHospitalityFolio: (_contextKey: string, stayId: string | null) => ({
    data: stayId
      ? {
          id: `folio-${stayId}`,
          stay_id: stayId,
          guest_name: "Ada Guest",
          status: "open",
          currency: "NGN",
          total: "25000",
          paid: "10000",
          balance: "15000",
          lines: [
            {
              id: `line-${stayId}`,
              description: `Account item for ${stayId}`,
              category: "service",
              amount: "25000",
              currency: "NGN",
              created_at: "2027-01-03T19:00:00Z",
            },
          ],
        }
      : null,
    isPending: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
  }),
}));

vi.mock("../use-hospitality-access", () => ({
  useHospitalityAccess: () => ({
    organization: { id: "org-1" },
    selectedSite: { id: "site-1" },
    user: { id: "user-1" },
    contextKey: "org-1:site-1:user-1",
    siteTimezone: "Africa/Lagos",
    isLoading: false,
    profile: { isError: false, refetch: vi.fn() },
    allowed: () => true,
  }),
}));

it("shows a guest overview with the active stay and contact snapshot", () => {
  render(<GuestDetailsScreen guestId="party-1" />);

  expect(screen.getAllByRole("heading", { name: "Ada Guest" })).toHaveLength(2);
  expect(
    screen.getByRole("link", { name: "ada@example.test" }),
  ).toHaveAttribute("href", "mailto:ada@example.test");
  expect(
    screen.getByRole("link", { name: /\+234 800 000 0000/ }),
  ).toHaveAttribute("href", "tel:+234 800 000 0000");
  expect(screen.getByText(/Currently staying in Suite 12/)).toBeInTheDocument();
  expect(screen.getByText("Also staying:").parentElement).toHaveTextContent(
    "Sam Guest",
  );
  expect(screen.getByText("Late arrival noted")).toBeInTheDocument();
  expect(screen.getByRole("tab", { name: "Overview" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
});

it("shows stay history and lets admins inspect a selected stay folio", () => {
  render(<GuestDetailsScreen guestId="party-1" />);

  fireEvent.click(screen.getByRole("tab", { name: "Stays & rooms" }));
  const history = screen.getByRole("table", { name: "Guest stay history" });
  expect(within(history).getAllByText("Suite 12").length).toBeGreaterThan(0);
  expect(within(history).getAllByText(/Sam Guest/).length).toBeGreaterThan(0);
  expect(
    within(history).getAllByRole("link", { name: /View folio/ }),
  ).toHaveLength(3);

  fireEvent.click(screen.getByRole("tab", { name: "Account activity" }));
  expect(screen.getByText("Current stay account")).toBeInTheDocument();
  expect(
    screen.getAllByText("Account item for stay-active").length,
  ).toBeGreaterThan(0);
  fireEvent.change(screen.getByRole("combobox", { name: "Account for stay" }), {
    target: { value: "stay-previous" },
  });
  expect(screen.getByText("Stay account activity")).toBeInTheDocument();
  expect(
    screen.getAllByText("Account item for stay-previous").length,
  ).toBeGreaterThan(0);
});
