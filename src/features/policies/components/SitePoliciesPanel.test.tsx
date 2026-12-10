import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SitePoliciesPanel } from "./SitePoliciesPanel";

const mocks = vi.hoisted(() => ({
    url: new URLSearchParams(),
    syncToUrl: vi.fn(),
}));

const policy = (key: string, name: string) => ({
    key,
    name,
    description: "",
    category: "module",
    owner: "test",
    module: "billing",
    domains: ["residential"],
    value_type: "boolean",
    default: true,
    group: "test",
    group_label: "Test",
    options: [],
    minimum: null,
    maximum: null,
    unit: null,
    site_overridable: true,
    template_configurable: true,
    guardrail: false,
    enforcement: "test",
    permissions: [],
    definition_version: 1,
    deprecated: false,
    replaced_by: null,
    effective_value: true,
    source: "platform_default",
    site_override_value: null,
    has_site_override: false,
    template_value: null,
    template_id: null,
    template_name: null,
    editable: true,
});

const catalog = {
    site_id: "site-1",
    use_case: "residential",
    modules: ["billing"],
    template: null,
    groups: [
        {
            key: "access_operations",
            label: "Access operations",
            policies: [policy("access.invitation.max_guests", "Maximum guests")],
        },
        {
            key: "charge_cadence",
            label: "Charge cadence",
            policies: [
                policy("charges.cadence.selection", "Let parties choose a cadence"),
            ],
        },
    ],
    policies: [
        policy("access.invitation.max_guests", "Maximum guests"),
        policy("charges.cadence.selection", "Let parties choose a cadence"),
    ],
};

const history = [
    {
        id: "event-1",
        policy_key: "charges.cadence.selection",
        policy_name: "Let parties choose a cadence",
        site_id: "site-1",
        source: "site_override",
        reason: "Standardized at the site",
        created_at: "2026-12-01T10:00:00Z",
    },
];

vi.mock("../queries", () => ({
    useSitePolicies: () => ({
        data: catalog,
        isPending: false,
        isError: false,
        refetch: vi.fn(),
    }),
    useSetSitePolicy: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useResetSitePolicy: () => ({ mutateAsync: vi.fn() }),
    useSitePolicyHistory: () => ({ data: history, isPending: false }),
}));

vi.mock("@/features/context/use-site-access", () => ({
    useSiteAccess: () => ({ siteTimezone: "UTC" }),
}));

vi.mock("@/hooks/use-url-query-sync", () => ({
    useUrlQuerySync: () => ({
        searchParams: mocks.url,
        syncToUrl: mocks.syncToUrl,
    }),
}));

vi.mock("./SitePolicyRow", () => ({
    SitePolicyRow: ({ policy: row }: { policy: { name: string } }) => (
        <div>{row.name}</div>
    ),
}));

beforeEach(() => {
    vi.clearAllMocks();
});

describe("site policy sections", () => {
    it("uses the URL query to open recent changes", () => {
        mocks.url = new URLSearchParams("policy=history");
        render(<SitePoliciesPanel siteId="site-1" canEdit />);

        expect(
            screen.getByRole("heading", { name: "Recent policy changes" }),
        ).toBeInTheDocument();
        expect(
            screen.getByText("Let parties choose a cadence"),
        ).toBeInTheDocument();
        expect(screen.queryByText("Maximum guests")).not.toBeInTheDocument();
    });

    it("opens the policy group named by the URL", () => {
        mocks.url = new URLSearchParams("policy=charge_cadence");
        render(<SitePoliciesPanel siteId="site-1" canEdit />);

        expect(
            screen.getByRole("heading", { name: "Charge cadence" }),
        ).toBeInTheDocument();
        expect(
            screen.getByText("Let parties choose a cadence"),
        ).toBeInTheDocument();
        expect(
            screen.queryByRole("heading", { name: "Recent policy changes" }),
        ).not.toBeInTheDocument();
    });

    it("writes the selected section to the URL", () => {
        mocks.url = new URLSearchParams("policy=charge_cadence");
        render(<SitePoliciesPanel siteId="site-1" canEdit />);

        fireEvent.click(screen.getByRole("tab", { name: "Access operations" }));
        expect(mocks.syncToUrl).toHaveBeenCalledWith({
            policy: "access_operations",
        });
    });
});
