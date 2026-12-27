import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AttentionBoard } from "./AttentionBoard";

const mocks = vi.hoisted(() => ({
    attention: vi.fn(),
    refetch: vi.fn(),
}));

vi.mock("@/hooks/use-admin-analytics", () => ({
    useOperationsAttention: mocks.attention,
}));
vi.mock("@/hooks/use-url-query-sync", () => ({
    useUrlQuerySync: () => ({
        initializeFromUrl: (key: string) => (key === "kind" ? "all" : ""),
        syncToUrl: vi.fn(),
    }),
}));
vi.mock("@/features/context/use-workspace-context", () => ({
    useWorkspaceContext: () => ({
        data: { effective_use_case: "mixed_use" },
        isPending: false,
    }),
}));

const queue = {
    site_id: "site",
    site_name: "Harbour Complex",
    generated_at: "2026-12-01T10:00:00Z",
    total: 5,
    categories: [
        {
            kind: "maintenance" as const,
            count: 2,
            items: [
                {
                    code: "maintenance.past_due",
                    kind: "maintenance" as const,
                    subject_type: "maintenance_request",
                    subject_id: "job-1",
                    site_id: "site",
                    domain: "mixed_use",
                    place_name: "Block B",
                    due_at: "2026-11-28T09:00:00Z",
                },
                {
                    code: "maintenance.awaiting_triage",
                    kind: "maintenance" as const,
                    subject_type: "maintenance_request",
                    subject_id: "job-2",
                    site_id: "site",
                    domain: "mixed_use",
                    place_name: "Block C",
                },
            ],
        },
        {
            kind: "billing" as const,
            count: 3,
            items: [
                {
                    code: "billing.charge_overdue",
                    kind: "billing" as const,
                    subject_type: "charge_schedule",
                    subject_id: "charge",
                    site_id: "site",
                    party_name: "Ada Payer",
                    due_at: "2026-11-20T09:00:00Z",
                    amount: "250.00",
                    currency: "NGN",
                },
            ],
        },
    ],
};

function setAttention(data: unknown, extra: Record<string, unknown> = {}) {
    mocks.attention.mockReturnValue({
        data,
        isPending: false,
        isError: false,
        isFetching: false,
        refetch: mocks.refetch,
        ...extra,
    });
}

describe("AttentionBoard", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("lists every open decision grouped by category", () => {
        setAttention(queue);
        render(<AttentionBoard />);

        // The API rejects limit > 25; the board must never ask for more.
        expect(mocks.attention).toHaveBeenCalledWith(25);
        expect(
            screen.getByRole("heading", { name: "Attention board" }),
        ).toBeInTheDocument();
        expect(screen.getByText("5 open")).toBeInTheDocument();
        expect(
            screen.getByRole("region", { name: "Maintenance" }),
        ).toHaveTextContent("Maintenance past due");
        expect(
            screen.getByRole("region", { name: "Billing" }),
        ).toHaveTextContent("Ada Payer");
        expect(
            screen.getByRole("region", { name: "Billing" }),
        ).toHaveTextContent("Showing 1 of 3");
        expect(
            screen.getByRole("link", { name: /Maintenance past due/ }),
        ).toHaveAttribute("href", "/admin/mixed-use/maintenance");
    });

    it("filters the board to one category", () => {
        setAttention(queue);
        render(<AttentionBoard />);

        fireEvent.click(screen.getByRole("button", { name: /^Billing/ }));

        expect(screen.getByRole("button", { name: /^Billing/ })).toHaveAttribute(
            "aria-pressed",
            "true",
        );
        expect(screen.queryByRole("region", { name: "Maintenance" })).toBeNull();
        expect(screen.getByRole("region", { name: "Billing" })).toBeInTheDocument();
    });

    it("searches by party and place", () => {
        setAttention(queue);
        render(<AttentionBoard />);

        fireEvent.change(screen.getByLabelText("Search attention items"), {
            target: { value: "block c" },
        });

        expect(screen.getByRole("region", { name: "Maintenance" })).toHaveTextContent(
            "New maintenance request",
        );
        expect(
            screen.queryByRole("region", { name: "Billing" }),
        ).toBeNull();
    });

    it("says so when the property has nothing waiting", () => {
        setAttention({ ...queue, total: 0, categories: [] });
        render(<AttentionBoard />);

        expect(
            screen.getByText("Nothing is waiting on a decision"),
        ).toBeInTheDocument();
    });

    it("isolates a failed board behind a retry", () => {
        setAttention(undefined, { isError: true });
        render(<AttentionBoard />);

        fireEvent.click(
            screen.getByRole("button", { name: "Retry attention board" }),
        );
        expect(mocks.refetch).toHaveBeenCalledOnce();
    });

    it("renders plugin categories with their declared metadata and link", () => {
        setAttention({
            ...queue,
            total: 6,
            categories: [
                ...queue.categories,
                {
                    kind: "enfold-work-management.work_orders",
                    count: 1,
                    label: "Work orders",
                    tone: "warning",
                    icon: "clipboard-list",
                    plugin_slug: "enfold-work-management",
                    items: [
                        {
                            code: "enfold-work-management.work_order.overdue",
                            kind: "enfold-work-management.work_orders",
                            subject_type: "work_order",
                            subject_id: "order-1",
                            site_id: "site",
                            label: "Work order past due",
                            href: "/plugins/enfold-work-management/work-orders/order-1",
                        },
                    ],
                },
            ],
        });
        render(<AttentionBoard />);

        expect(
            screen.getByRole("region", { name: "Work orders" }),
        ).toHaveTextContent("Work order past due");
        expect(
            screen.getByRole("link", { name: /Work order past due/ }),
        ).toHaveAttribute(
            "href",
            "/plugins/enfold-work-management/work-orders/order-1",
        );
    });
});
