import { humanize } from "@/lib/strings";
import type { WalletJournalEntry } from "./api";

export const KIND_LABELS: Record<string, string> = {
    funding: "Top-up",
    settlement: "Payment",
    refund: "Refund",
    adjustment: "Adjustment",
};

const MODULE_LABELS: Record<string, string> = {
    wallet: "Wallet",
    charge: "Charge",
    electricity: "Electricity",
    booking: "Booking",
    lease: "Lease",
    shared_expense: "Shared expense",
    wallet_migration: "Imported",
};

/** Human label for the module that posted a journal. */
export function moduleLabel(value?: string | null) {
    if (!value) return "Core";
    return MODULE_LABELS[value] ?? humanize(value);
}

export function kindLabel(value?: string | null) {
    if (!value) return "Journal";
    return KIND_LABELS[value] ?? humanize(value);
}

/** Client-side search across the fields a Party would recognise. */
export function matchesSearch(entry: WalletJournalEntry, term: string) {
    const needle = term.trim().toLowerCase();
    if (!needle) return true;
    return [
        entry.description,
        entry.reference,
        entry.source_reference,
        entry.kind,
        entry.amount,
        String(entry.amount_minor / 100),
    ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(needle));
}

function csvCell(value: unknown) {
    const text = String(value ?? "");
    return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

const CSV_HEADER = [
    "date",
    "kind",
    "direction",
    "amount",
    "currency",
    "reference",
    "module",
    "source_reference",
    "description",
];

/** CSV of the rows the user can currently see. */
export function toCsv(entries: WalletJournalEntry[]) {
    const rows = entries.map((entry) => [
        entry.created_at,
        kindLabel(entry.kind),
        entry.direction,
        entry.amount,
        entry.currency,
        entry.reference,
        moduleLabel(entry.source_module),
        entry.source_reference ?? "",
        entry.description ?? "",
    ]);
    return [CSV_HEADER, ...rows]
        .map((row) => row.map(csvCell).join(","))
        .join("\n");
}
