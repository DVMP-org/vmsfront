import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { GuestsDirectory } from "./GuestsDirectory";

const guest = {
    party_id: "party-1",
    display_name: "Ada Guest",
    email: "ada@example.test",
    phone: "+234 800 000 0000",
    is_active: true,
    stays_count: 3,
    stay_id: "stay-1",
    stay_status: "checked_in" as const,
    planned_check_in: "2027-01-02T15:00:00Z",
    planned_check_out: "2027-01-04T11:00:00Z",
    actual_check_in: "2027-01-02T15:10:00Z",
    actual_check_out: null,
};
const currentStay = {
    id: "stay-1",
    status: "checked_in",
    planned_check_in: "2027-01-02T15:00:00Z",
    planned_check_out: "2027-01-04T11:00:00Z",
    actual_check_in: "2027-01-02T15:10:00Z",
    actual_check_out: null,
    is_overstay: false,
    room_assignments: [{ id: "assignment-1", room: { id: "room-1", name: "Suite 12" } }],
};
const upcomingStay = {
    ...currentStay,
    id: "stay-upcoming",
    status: "reserved",
    planned_check_in: "2027-02-02T15:00:00Z",
    planned_check_out: "2027-02-04T11:00:00Z",
    actual_check_in: null,
};
const previousStay = {
    ...currentStay,
    id: "stay-previous",
    status: "checked_out",
    planned_check_in: "2026-12-02T15:00:00Z",
    planned_check_out: "2026-12-04T11:00:00Z",
    actual_check_in: "2026-12-02T15:10:00Z",
    actual_check_out: "2026-12-04T11:15:00Z",
};
const folio = {
    id: "folio-1",
    stay_id: "stay-1",
    guest_name: "Ada Guest",
    status: "open",
    currency: "NGN",
    total: "25000",
    paid: "10000",
    balance: "15000",
    lines: [{
        id: "line-1",
        description: "Dinner service",
        category: "service",
        amount: "5000",
        currency: "NGN",
        created_at: "2027-01-03T19:00:00Z",
    }],
};

vi.mock("../queries", () => ({
    useHospitalityGuests: () => ({
        data: { items: [guest], total: 1, page: 1, page_size: 20, total_pages: 1 },
        isPending: false,
        isError: false,
        refetch: vi.fn(),
    }),
    useHospitalityGuest: () => ({ data: { ...guest, stays: [upcomingStay, currentStay, previousStay] }, isPending: false, isError: false }),
    useHospitalityFolio: () => ({ data: folio, isPending: false, isError: false }),
    useResendGuestOnboarding: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock("../use-hospitality-access", () => ({
    useHospitalityAccess: () => ({
        organization: { id: "org-1" },
        contextKey: "org-1:site-1:user-1",
        siteTimezone: "Africa/Lagos",
        isLoading: false,
        profile: { isError: false, refetch: vi.fn() },
        allowed: () => true,
    }),
}));

it("lists one row per guest with their stay state and contact", () => {
    render(<GuestsDirectory />);

    expect(screen.getByRole("heading", { name: "Guests" })).toBeInTheDocument();
    expect(screen.getAllByText("Ada Guest").length).toBeGreaterThan(0);
    expect(screen.getAllByText("ada@example.test").length).toBeGreaterThan(0);
    expect(screen.getAllByText("+234 800 000 0000").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Checked in").length).toBeGreaterThan(0);
    expect(screen.getAllByText("3 stays on record").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Current stay").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Stay dates").length).toBeGreaterThan(0);
    expect(screen.queryByText("Open stay")).toBeNull();
    expect(screen.queryByRole("button", { name: "Card view" })).toBeNull();
    expect(screen.getByRole("button", { name: "Use comfortable row density" })).toBeInTheDocument();
});

it("opens a current-stay snapshot with folio activity and filtered booking link", async () => {
    render(<GuestsDirectory />);

    fireEvent.click(screen.getByRole("button", { name: "Guest snapshot" }));

    expect(await screen.findByText("Current stay activity")).toBeInTheDocument();
    expect(screen.getByText("Dinner service")).toBeInTheDocument();
    expect(screen.getByText(/25,000/)).toBeInTheDocument();
    const folioSnapshot = screen.getByRole("region", { name: "Current stay activity" });
    expect(within(folioSnapshot).getByRole("link", { name: /View folio/ })).toHaveAttribute(
        "href",
        "/admin/hospitality/billing/stay-1",
    );
    expect(screen.getByRole("link", { name: "View bookings" })).toHaveAttribute(
        "href",
        "/admin/bookings?guest=ada%40example.test&guest_name=Ada%20Guest",
    );
    const recentStays = screen.getByRole("region", { name: "Recent stays" });
    expect(
        within(recentStays)
            .getAllByRole("link", { name: /View folio/ })
            .map((link) => link.getAttribute("href")),
    ).toEqual(["/admin/hospitality/billing/stay-previous"]);
});
