import {
  BedDouble,
  CreditCard,
  FileClock,
  FileText,
  ShieldAlert,
  Wrench,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { formatMoney } from "@/lib/currency";
import { formatDateTime } from "@/lib/datetime";
import type { ToneName } from "@/lib/tone";
import type {
  AttentionCategory,
  AttentionItem,
  AttentionKind,
  OperationsAttention,
} from "@/types";

/**
 * The dashboard panel returns the first `limit` items of each category. The
 * attention board asks for the server maximum: the API validates `limit` with
 * `le=25` (`MAX_LIMIT` in `operations_attention_service.py`), so any larger
 * request is a 400 rather than a clamped result.
 */
export const ATTENTION_BOARD_LIMIT = 25;

/** The interface owns the sentence an operator reads; the API only sends a
 * machine code. Adding a new code on the server means adding its copy here.
 */
const CODE_COPY: Record<string, string> = {
  "billing.charge_overdue": "Charge past due",
  "maintenance.past_due": "Maintenance past due",
  "maintenance.awaiting_triage": "New maintenance request",
  "maintenance.sla_response_breached": "Maintenance not picked up in time",
  "maintenance.sla_resolution_breached":
    "Maintenance past its resolution target",
  "stay.expiring": "Guest stay ending soon",
  "stay.extension_requested": "Guest requested a stay extension",
  "lease.expiring": "Lease ending soon",
  "document.expiring": "Document expiry needs review",
};

export interface AttentionKindMeta {
  label: string;
  href: string;
  Icon: LucideIcon;
  /** Semantic tone for the icon tile, rail and count pill. */
  tone: ToneName;
  /** One line of context: why this category needs a decision. */
  purpose: string;
}

export const ATTENTION_KIND_META: Record<AttentionKind, AttentionKindMeta> = {
  billing: {
    label: "Billing",
    href: "/admin/charges",
    Icon: CreditCard,
    tone: "warning",
    purpose: "Money owed past its due date.",
  },
  maintenance: {
    label: "Maintenance",
    href: "/admin/residential/maintenance",
    Icon: Wrench,
    tone: "danger",
    purpose: "Work that is late, unanswered or over its target.",
  },
  stay: {
    label: "Stays",
    href: "/admin/hospitality/calendar",
    Icon: BedDouble,
    tone: "info",
    purpose: "Arrivals, departures and extension requests.",
  },
  lease: {
    label: "Leases",
    href: "/admin/leases",
    Icon: FileClock,
    tone: "warning",
    purpose: "Agreements approaching their end date.",
  },
  documents: {
    label: "Documents",
    href: "/admin/documents",
    Icon: FileText,
    tone: "info",
    purpose: "Evidence that expires and needs replacing.",
  },
  access: {
    label: "Access",
    href: "/admin/passages",
    Icon: ShieldAlert,
    tone: "neutral",
    purpose: "Credentials and passages waiting on a decision.",
  },
};

const FALLBACK_KIND: AttentionKindMeta = {
  label: "Other",
  href: "/admin",
  Icon: ShieldAlert,
  tone: "neutral",
  purpose: "Unclassified work awaiting a decision.",
};

export function attentionKindMeta(kind: string): AttentionKindMeta {
  return ATTENTION_KIND_META[kind as AttentionKind] ?? FALLBACK_KIND;
}

/** Most consequential first: overdue money and work outrank informational kinds. */
const TONE_RANK: Record<ToneName, number> = {
  danger: 0,
  warning: 1,
  info: 2,
  success: 3,
  neutral: 4,
};

export function attentionTitle(item: AttentionItem) {
  return CODE_COPY[item.code] ?? item.code.replaceAll("_", " ");
}

export function attentionContext(item: AttentionItem) {
  const parts = [item.place_name, item.party_name].filter(
    (part): part is string => Boolean(part),
  );
  return parts.length ? parts.join(" · ") : "Property-wide";
}

function maintenanceSegment(
  domain: string | null | undefined,
  fallbackUseCase: string,
) {
  for (const candidate of [domain, fallbackUseCase]) {
    if (!candidate) continue;
    const key = candidate.trim().toLowerCase().replaceAll(" ", "_");
    if (key === "mixed_use") return "mixed-use";
    if (["residential", "commercial", "hospitality"].includes(key)) return key;
  }
  return null;
}

function maintenanceHref(
  domain: string | null | undefined,
  fallbackUseCase: string,
) {
  const segment = maintenanceSegment(domain, fallbackUseCase);
  return segment ? `/admin/${segment}/maintenance` : "/admin";
}

/** Where an operator resolves this exact item. */
export function attentionItemHref(item: AttentionItem, useCase: string) {
  if (item.code === "stay.extension_requested") {
    return item.booking_id
      ? `/admin/bookings/${item.booking_id}?tab=extension-request`
      : `/admin/hospitality/calendar?stayId=${item.subject_id}`;
  }
  if (item.kind === "maintenance") return maintenanceHref(item.domain, useCase);
  return attentionKindMeta(item.kind).href;
}

/** Where an operator can see the rest of a category. */
export function attentionCategoryHref(kind: string, useCase: string) {
  if (kind === "maintenance") return maintenanceHref(null, useCase);
  return attentionKindMeta(kind).href;
}

export interface AttentionDueState {
  /** `danger` once the date has passed, `warning` inside two days. */
  tone: ToneName;
  label: string;
  /** Whole days relative to today; negative when overdue. */
  days: number;
}

const DAY_MS = 86_400_000;

function startOfDay(date: Date) {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  ).getTime();
}

/**
 * Deadlines read as decisions, not timestamps: "Overdue by 3 days",
 * "Due today", "Due in 2 days". Calendar-day maths keeps the phrase stable
 * across time zones; the exact timestamp stays visible in the detail line.
 */
export function attentionDueState(
  dueAt?: string | null,
  now: Date = new Date(),
): AttentionDueState | null {
  if (!dueAt) return null;
  const due = new Date(dueAt);
  if (Number.isNaN(due.getTime())) return null;

  const days = Math.round((startOfDay(due) - startOfDay(now)) / DAY_MS);
  if (days < 0) {
    return {
      tone: "danger",
      days,
      label:
        days === -1
          ? "Overdue by a day"
          : `Overdue by ${Math.abs(days)} days`,
    };
  }
  if (days === 0) return { tone: "warning", days, label: "Due today" };
  if (days === 1) return { tone: "warning", days, label: "Due tomorrow" };
  return {
    tone: days <= 3 ? "warning" : "neutral",
    days,
    label: `Due in ${days} days`,
  };
}

/** `date · money`, whichever parts the item carries. */
export function attentionDetail(item: AttentionItem, timeZone?: string | null) {
  const details: string[] = [];
  if (item.due_at) details.push(formatDateTime(item.due_at, timeZone));
  if (item.amount != null && item.currency) {
    details.push(formatMoney(item.amount, item.currency));
  }
  return details.join(" · ");
}

/** Categories with work, most consequential first. */
export function attentionCategories(queue?: OperationsAttention) {
  return [...(queue?.categories ?? [])]
    .filter((category) => category.count > 0)
    .sort((left, right) => {
      const rank =
        TONE_RANK[attentionKindMeta(left.kind).tone] -
        TONE_RANK[attentionKindMeta(right.kind).tone];
      return rank !== 0 ? rank : right.count - left.count;
    });
}

/** Every item the queue returned, most consequential first. */
export function attentionQueueItems(queue?: OperationsAttention) {
  return attentionCategories(queue).flatMap((category) =>
    category.items.map((item) => ({ category, item })),
  );
}

export interface AttentionFilter {
  /** Free text matched against the title, code, place and party. */
  query?: string;
  /** `all` shows every category. */
  kind?: AttentionKind | "all";
}

export function filterAttention(
  queue: OperationsAttention | undefined,
  { query = "", kind = "all" }: AttentionFilter,
) {
  const needle = query.trim().toLowerCase();
  const categories = attentionCategories(queue)
    .filter((category) => kind === "all" || category.kind === kind)
    .map((category) => ({
      ...category,
      items: category.items.filter((item) => {
        if (!needle) return true;
        return [
          attentionTitle(item),
          item.code,
          item.place_name,
          item.party_name,
        ]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(needle));
      }),
    }))
    .filter((category) => category.items.length > 0);

  return {
    categories,
    total: categories.reduce((sum, category) => sum + category.count, 0),
  };
}

/** Share of the queue each category represents, for the distribution rail. */
export function attentionDistribution(categories: AttentionCategory[]) {
  const total = categories.reduce((sum, category) => sum + category.count, 0);
  return categories.map((category) => ({
    category,
    kind: attentionKindMeta(category.kind),
    percent: total ? Math.max(2, Math.round((category.count / total) * 100)) : 0,
  }));
}

export function attentionSummary(queue?: OperationsAttention) {
  const items = attentionQueueItems(queue).map(({ item }) => item);
  const overdue = items.filter(
    (item) => attentionDueState(item.due_at)?.tone === "danger",
  ).length;
  const dueSoon = items.filter(
    (item) => attentionDueState(item.due_at)?.tone === "warning",
  ).length;
  return {
    total: queue?.total ?? 0,
    overdue,
    dueSoon,
    categories: attentionCategories(queue).length,
  };
}
