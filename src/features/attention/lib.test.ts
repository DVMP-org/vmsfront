import { describe, expect, it } from "vitest";

import type { OperationsAttention } from "@/types";
import {
    attentionCategories,
    attentionCategoryMeta,
    attentionDueState,
    attentionItemHref,
    attentionKindMeta,
    attentionTitle,
    attentionSummary,
    filterAttention,
} from "./lib";

const queue: OperationsAttention = {
    site_id: "site",
    site_name: "Harbour",
    generated_at: "2026-12-01T10:00:00Z",
    total: 7,
    categories: [
        {
            kind: "documents",
            count: 1,
            items: [
                {
                    code: "document.expiring",
                    kind: "documents",
                    subject_type: "document",
                    subject_id: "doc",
                    site_id: "site",
                    place_name: "Block A",
                },
            ],
        },
        {
            kind: "maintenance",
            count: 2,
            items: [
                {
                    code: "maintenance.past_due",
                    kind: "maintenance",
                    subject_type: "maintenance_request",
                    subject_id: "job-1",
                    site_id: "site",
                    domain: "mixed_use",
                    place_name: "Block B",
                    due_at: "2026-11-28T09:00:00Z",
                },
                {
                    code: "maintenance.awaiting_triage",
                    kind: "maintenance",
                    subject_type: "maintenance_request",
                    subject_id: "job-2",
                    site_id: "site",
                    domain: "mixed_use",
                    due_at: "2026-12-02T09:00:00Z",
                },
            ],
        },
        {
            kind: "billing",
            count: 4,
            items: [
                {
                    code: "billing.charge_overdue",
                    kind: "billing",
                    subject_type: "charge_schedule",
                    subject_id: "charge",
                    site_id: "site",
                    party_name: "Ada Payer",
                    due_at: "2026-12-01T09:00:00Z",
                    amount: "250.00",
                    currency: "NGN",
                },
            ],
        },
    ],
};

describe("attention lib", () => {
    it("phrases deadlines as decisions", () => {
        const now = new Date("2026-12-10T12:00:00Z");

        expect(attentionDueState("2026-12-07T09:00:00Z", now)).toEqual({
            tone: "danger",
            days: -3,
            label: "Overdue by 3 days",
        });
        expect(attentionDueState("2026-12-10T08:00:00Z", now)?.label).toBe(
            "Due today",
        );
        expect(attentionDueState("2026-12-11T08:00:00Z", now)?.label).toBe(
            "Due tomorrow",
        );
        expect(attentionDueState("2026-12-20T08:00:00Z", now)).toEqual({
            tone: "neutral",
            days: 10,
            label: "Due in 10 days",
        });
        expect(attentionDueState(null, now)).toBeNull();
        expect(attentionDueState("not-a-date", now)).toBeNull();
    });

    it("orders categories by consequence, then by volume", () => {
        expect(attentionCategories(queue).map((item) => item.kind)).toEqual([
            "maintenance",
            "billing",
            "documents",
        ]);
    });

    it("filters by category and by free text", () => {
        expect(
            filterAttention(queue, { kind: "billing" }).categories.map(
                (item) => item.kind,
            ),
        ).toEqual(["billing"]);

        const searched = filterAttention(queue, { query: "block b" });
        expect(searched.categories).toHaveLength(1);
        expect(searched.categories[0].items[0].subject_id).toBe("job-1");

        expect(filterAttention(queue, { query: "nothing here" }).total).toBe(0);
    });

    it("routes maintenance to the item's operating domain", () => {
        expect(
            attentionItemHref(queue.categories[1].items[0], "residential"),
        ).toBe("/admin/mixed-use/maintenance");
        expect(
            attentionItemHref(queue.categories[2].items[0], "residential"),
        ).toBe("/admin/charges");
    });

    it("summarises overdue and due-soon work", () => {
        const day = 86_400_000;
        const at = (offset: number) =>
            new Date(Date.now() + offset * day).toISOString();
        const dated: OperationsAttention = {
            ...queue,
            total: 3,
            categories: [
                {
                    kind: "billing",
                    count: 3,
                    items: [
                        { ...queue.categories[2].items[0], subject_id: "late", due_at: at(-4) },
                        { ...queue.categories[2].items[0], subject_id: "today", due_at: at(0) },
                        { ...queue.categories[2].items[0], subject_id: "later", due_at: at(20) },
                    ],
                },
            ],
        };

        expect(attentionSummary(dated)).toEqual({
            total: 3,
            overdue: 1,
            dueSoon: 1,
            categories: 1,
        });
        expect(attentionSummary(queue).total).toBe(7);
        expect(attentionSummary(queue).categories).toBe(3);
    });

    it("keeps a label and tone for unknown kinds", () => {
        expect(attentionKindMeta("unknown")).toEqual(
            expect.objectContaining({ label: "Other", tone: "neutral" }),
        );
    });

    it("renders plugin categories after core categories with their metadata", () => {
        const pluginQueue: OperationsAttention = {
            ...queue,
            total: 3,
            categories: [
                queue.categories[1],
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
        };
        const plugin = pluginQueue.categories[1];

        expect(attentionCategories(pluginQueue).map((item) => item.kind)).toEqual([
            "maintenance",
            "enfold-work-management.work_orders",
        ]);
        expect(attentionCategoryMeta(plugin)).toEqual(
            expect.objectContaining({ label: "Work orders", tone: "warning" }),
        );
        expect(attentionTitle(plugin.items[0])).toBe("Work order past due");
        expect(attentionItemHref(plugin.items[0], "residential")).toBe(
            "/plugins/enfold-work-management/work-orders/order-1",
        );
    });
});
