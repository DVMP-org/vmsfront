import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import OrganizationsPage from "./page";

const selectOrganization = vi.fn();

const organizations = vi.hoisted(() => [
    {
        id: "org-current",
        slug: "harbour",
        name: "Harbour Estate",
        logo_url: null,
        subscription: { status: "active" },
    },
    {
        id: "org-other",
        slug: "harbour-offices",
        name: "Harbour Offices",
        logo_url: null,
        subscription: { status: "active" },
    },
]);

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
vi.mock("@/components/layout/Header", () => ({
    Header: () => <header>Organization header</header>,
}));
vi.mock("@/store/auth-store", () => ({
    useAuthStore: () => ({ user: { first_name: "Ada", email: "ada@example.com" } }),
}));
vi.mock("@/hooks/use-auth", () => ({
    useProfile: () => ({ data: null }),
}));
vi.mock("@/hooks/use-organization", () => ({
    useMyOrganizations: () => ({ data: organizations, isLoading: false }),
    useCurrentOrganization: () => ({ organization: organizations[0] }),
    useSelectOrganization: () => ({ selectOrganization }),
}));

describe("OrganizationsPage", () => {
    beforeEach(() => {
        selectOrganization.mockClear();
    });

    it("marks the organization this browser is already in", () => {
        render(<OrganizationsPage />);

        expect(
            screen.getByRole("button", {
                name: "Open Harbour Estate organization workspace",
            }),
        ).toHaveTextContent("Current");
        expect(
            screen.getByRole("button", {
                name: "Open Harbour Offices organization workspace",
            }),
        ).not.toHaveTextContent("Current");
    });

    it("opens the workspace when the already-current organization is clicked", () => {
        render(<OrganizationsPage />);

        fireEvent.click(
            screen.getByRole("button", {
                name: "Open Harbour Estate organization workspace",
            }),
        );

        expect(selectOrganization).toHaveBeenCalledWith(organizations[0]);
    });
});
