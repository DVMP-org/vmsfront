import {
  AlarmClock,
  BedDouble,
  CalendarClock,
  ClipboardList,
  CreditCard,
  FileClock,
  FileText,
  Hammer,
  ListChecks,
  Receipt,
  ShieldAlert,
  Wrench,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { formatMoney } from "@/lib/currency";
import { formatDateTime } from "@/lib/datetime";
import { withSite } from "@/lib/site-context";
import { humanize } from "@/lib/strings";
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

const PLUGIN_ATTENTION_ICONS: Record<string, LucideIcon> = {
  "alarm-clock": AlarmClock,
  "bed-double": BedDouble,
  "calendar-clock": CalendarClock,
  "clipboard-list": ClipboardList,
  "credit-card": CreditCard,
  "file-clock": FileClock,
  "file-text": FileText,
  hammer: Hammer,
  "list-checks": ListChecks,
  receipt: Receipt,
  "shield-alert": ShieldAlert,
  wrench: Wrench,
};

const ATTENTION_TONES: readonly ToneName[] = [
  "neutral",
  "info",
  "success",
  "warning",
  "danger",
];

export const ATTENTION_ICON_NAMES = Object.keys(PLUGIN_ATTENTION_ICONS);

export function attentionKindMeta(kind: string): AttentionKindMeta {
  return ATTENTION_KIND_META[kind as AttentionKind] ?? FALLBACK_KIND;
}

function pluginAttentionTone(tone?: string | null): ToneName {
  return ATTENTION_TONES.includes(tone as ToneName)
    ? (tone as ToneName)
    : "neutral";
}

function pluginAttentionIcon(icon?: string | null): LucideIcon {
  return (icon && PLUGIN_ATTENTION_ICONS[icon]) || ShieldAlert;
}

/** Resolve a category's presentation, preferring Core-projected plugin metadata. */
export function attentionCategoryMeta(
  category: AttentionCategory,
): AttentionKindMeta {
  if (!category.plugin_slug) return attentionKindMeta(category.kind);
  return {
    label: category.label || category.kind,
    href: attentionCategoryHref(category.kind, "", category),
    Icon: pluginAttentionIcon(category.icon),
    tone: pluginAttentionTone(category.tone),
    purpose: "",
  };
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
  return item.label ?? CODE_COPY[item.code] ?? humanize(item.code);
}

export function attentionContext(item: AttentionItem) {
  const parts = [item.place_name, item.party_name].filter(
    (part): part is string => Boolean(part),
  );
  return parts.length ? parts.join(" · ") : "Site-wide";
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
  if (item.href) return withSite(item.href, item.site_id);
  if (item.code === "stay.extension_requested") {
    return item.booking_id
      ? `/admin/bookings/${item.booking_id}?tab=extension-request`
      : `/admin/hospitality/calendar?stayId=${item.subject_id}`;
  }
  if (item.kind === "maintenance") return maintenanceHref(item.domain, useCase);
  return attentionKindMeta(item.kind).href;
}

/** Where an operator can see the rest of a category. */
export function attentionCategoryHref(
  kind: string,
  useCase: string,
  category?: AttentionCategory,
) {
  if (category?.plugin_slug) {
    return `/admin/attention?kind=${encodeURIComponent(kind)}`;
  }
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
        days === -1 ? "Overdue by a day" : `Overdue by ${Math.abs(days)} days`,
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

/** The server count for one category, or null before the queue has loaded. */
export function attentionKindCount(
  queue: OperationsAttention | undefined,
  kind: string,
) {
  if (!queue) return null;
  return (
    queue.categories.find((category) => category.kind === kind)?.count ?? 0
  );
}

/** Categories with work, most consequential first; plugin categories follow. */
export function attentionCategories(queue?: OperationsAttention) {
  return [...(queue?.categories ?? [])]
    .filter((category) => category.count > 0)
    .map((category, index) => ({
      category,
      index,
      plugin: Boolean(category.plugin_slug),
      meta: attentionCategoryMeta(category),
    }))
    .sort((left, right) => {
      if (left.plugin !== right.plugin) return left.plugin ? 1 : -1;
      if (left.plugin && right.plugin) return left.index - right.index;
      const rank = TONE_RANK[left.meta.tone] - TONE_RANK[right.meta.tone];
      if (rank !== 0) return rank;
      if (left.category.count !== right.category.count) {
        return right.category.count - left.category.count;
      }
      return left.index - right.index;
    })
    .map(({ category }) => category);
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
  kind?: string;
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
    kind: attentionCategoryMeta(category),
    percent: total
      ? Math.max(2, Math.round((category.count / total) * 100))
      : 0,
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
