import { describe, expect, it } from "vitest";

import type { WalletJournalEntry } from "./api";
import {
    kindLabel,
    matchesSearch,
    moduleLabel,
    toCsv,
} from "./lib";

function entry(
    overrides: Partial<WalletJournalEntry> = {},
): WalletJournalEntry {
    return {
        id: "journal-1",
        reference: "REF-1",
        kind: "funding",
        description: "Wallet top-up",
        source_module: "wallet",
        source_reference: "txn-1",
        amount: "25.00",
        amount_minor: 2500,
        currency: "NGN",
        direction: "credit",
        created_at: "2026-11-20T09:15:00Z",
        ...overrides,
    };
}

describe("wallet activity helpers", () => {
    it("labels modules and kinds without leaking enums", () => {
        expect(moduleLabel("electricity")).toBe("Electricity");
        expect(moduleLabel("shared_expense")).toBe("Shared expense");
        expect(moduleLabel(null)).toBe("Core");
        expect(moduleLabel("mystery_module")).toBe("Mystery module");
        expect(kindLabel("mystery_kind")).toBe("Mystery kind");
        expect(kindLabel("settlement")).toBe("Payment");
        expect(kindLabel("adjustment")).toBe("Adjustment");
    });

    it("searches reference, description and source reference", () => {
        const item = entry();
        expect(matchesSearch(item, "REF-1")).toBe(true);
        expect(matchesSearch(item, "top-up")).toBe(true);
        expect(matchesSearch(item, "txn-1")).toBe(true);
        expect(matchesSearch(item, "25.00")).toBe(true);
        expect(matchesSearch(item, "nope")).toBe(false);
        expect(matchesSearch(item, "   ")).toBe(true);
    });

    it("escapes CSV cells and keeps one header row", () => {
        const csv = toCsv([
            entry({ description: 'Top-up, "bonus"\nline two' }),
        ]);
        const [header, row] = csv.split("\n").slice(0, 2);
        expect(header).toContain("date,kind,direction");
        expect(row).toContain('"Top-up, ""bonus""');
    });
});
