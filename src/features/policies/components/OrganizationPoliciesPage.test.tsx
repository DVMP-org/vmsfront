import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { OrganizationPoliciesPage } from "./OrganizationPoliciesPage";

const mocks = vi.hoisted(() => ({
    url: new URLSearchParams(),
    syncToUrl: vi.fn(),
}));

const overview = {
    available_policies: 2,
    template_count: 0,
    sites_with_template: 0,
    sites_without_template: 0,
    sites_with_overrides: 0,
    templates: [],
    recent_changes: [
        {
            id: "event-1",
            policy_key: "charges.cadence.selection",
            policy_name: "Charge cadence",
            site_id: null,
            template_id: null,
            reason: "Updated",
            created_at: "2026-12-01T10:00:00Z",
        },
    ],
};

vi.mock("@/hooks/use-organization", () => ({
    useCurrentOrganization: () => ({ organization: { slug: "acme" } }),
}));

vi.mock("@/hooks/use-admin-profile", () => ({
    useAdminProfile: () => ({ data: null }),
}));

vi.mock("@/hooks/use-url-query-sync", () => ({
    useUrlQuerySync: () => ({
        searchParams: mocks.url,
        syncToUrl: mocks.syncToUrl,
    }),
}));

vi.mock("../queries", () => ({
    useOrganizationPolicies: () => ({
        data: overview,
        isPending: false,
        isError: false,
    }),
    usePolicyAssignments: () => ({
        data: [],
        isPending: false,
        isError: false,
        isFetching: false,
        refetch: vi.fn(),
    }),
    usePolicyCatalog: () => ({ data: { groups: [] } }),
    useDeletePolicyTemplate: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useRemovePolicyAssignment: () => ({
        mutate: vi.fn(),
        isPending: false,
        variables: undefined,
    }),
}));

vi.mock("./PolicyTemplateDrawer", () => ({ PolicyTemplateDrawer: () => null }));
vi.mock("./TemplateAssignDrawer", () => ({ TemplateAssignDrawer: () => null }));
vi.mock("./OrganizationSitePolicyDrawer", () => ({
    OrganizationSitePolicyDrawer: () => null,
}));

beforeEach(() => {
    vi.clearAllMocks();
});

describe("organization policy sections", () => {
    it("uses the URL query to open recent changes", () => {
        mocks.url = new URLSearchParams("tab=changes");
        render(<OrganizationPoliciesPage />);

        expect(
            screen.getByRole("heading", { name: "Recent policy changes" }),
        ).toBeInTheDocument();
        expect(screen.getByText("Charge cadence")).toBeInTheDocument();
        expect(
            screen.queryByRole("heading", {
                name: "Site assignments and exceptions",
            }),
        ).not.toBeInTheDocument();
    });

    it("opens the standards section from the URL", () => {
        mocks.url = new URLSearchParams("tab=standards");
        render(<OrganizationPoliciesPage />);

        expect(screen.getByText("No standards yet")).toBeInTheDocument();
        expect(
            screen.queryByRole("heading", { name: "Recent policy changes" }),
        ).not.toBeInTheDocument();
    });

    it("writes a selected section to the URL", () => {
        mocks.url = new URLSearchParams("tab=changes");
        render(<OrganizationPoliciesPage />);

        fireEvent.click(screen.getByRole("tab", { name: "Site assignments" }));
        expect(mocks.syncToUrl).toHaveBeenCalledWith({ tab: "assignments" });
    });
});
