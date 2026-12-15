"use client";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Megaphone, Search } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { qualifiedPlaceName } from "@/features/workspaces/catalog";
import { useUrlQuerySync } from "@/hooks/use-url-query-sync";
import { formatDate, formatDateTime } from "@/lib/datetime";
import { cn } from "@/lib/utils";
import { announcementTone, type AnnouncementPriority } from "./announcements";
import { placeWorkspaceApi, type Announcement } from "./api";
import { usePlaceWorkspace } from "./PlaceWorkspaceShell";
import { EmptyRow, State, Tabs, surfaceClass } from "./ui";

function announcementPriorityLabel(priority?: string | null) {
  const labels: Record<AnnouncementPriority, string> = {
    low: "FYI",
    normal: "Notice",
    high: "Important",
    urgent: "Urgent",
  };
  return labels[announcementTone(priority)];
}

const announcementBadge: Record<
  AnnouncementPriority,
  "neutral" | "info" | "warning" | "danger"
> = {
  low: "neutral",
  normal: "info",
  high: "warning",
  urgent: "danger",
};
const relative = (value: string, timeZone?: string | null) => {
  const then = new Date(value).getTime();
  if (Number.isNaN(then)) return formatDate(value, timeZone);
  const minutes = Math.round((Date.now() - then) / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} d ago`;
  return formatDate(value, timeZone);
};

export function PlaceAnnouncementsSection() {
  const { place, party, site_timezone } = usePlaceWorkspace();
  const queryConfig = useMemo(
    () => ({
      announcements_tab: {
        defaultValue: "all",
        deserialize: (value: string | null) =>
          value && ["all", "important", "notice", "fyi"].includes(value)
            ? value
            : "all",
      },
      announcements_search: { defaultValue: "" },
    }),
    [],
  );
  const { initializeFromUrl, syncToUrl } = useUrlQuerySync({
    config: queryConfig,
    skipInitialSync: true,
  });
  const [tab, setTab] = useState<"all" | "important" | "notice" | "fyi">(
    () => initializeFromUrl("announcements_tab") || "all",
  );
  const [search, setSearch] = useState(
    () => initializeFromUrl("announcements_search") || "",
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  useEffect(() => {
    syncToUrl({ announcements_tab: tab, announcements_search: search });
  }, [search, syncToUrl, tab]);
  const query = useQuery({
    queryKey: ["place-announcements", place.id, party.id],
    queryFn: () => placeWorkspaceApi.announcements(place.id),
    retry: false,
  });
  const items = useMemo(() => query.data ?? [], [query.data]);
  const matches = (item: Announcement, bucket: typeof tab) => {
    const tone = announcementTone(item.priority);
    if (bucket === "all") return true;
    if (bucket === "important") return tone === "high" || tone === "urgent";
    if (bucket === "notice") return tone === "normal";
    return tone === "low";
  };
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return items.filter(
      (item) =>
        matches(item, tab) &&
        (!term ||
          item.title.toLowerCase().includes(term) ||
          item.body.toLowerCase().includes(term)),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, tab, search]);
  const selected =
    filtered.find((item) => item.id === selectedId) ?? filtered[0] ?? null;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs
          label="Announcement filters"
          value={tab}
          onChange={(value) => {
            setTab(value);
            setSelectedId(null);
          }}
          tabs={[
            { value: "all", label: "All", count: items.length },
            {
              value: "important",
              label: "Important",
              count: items.filter((item) => matches(item, "important")).length,
            },
            {
              value: "notice",
              label: "Notices",
              count: items.filter((item) => matches(item, "notice")).length,
            },
            {
              value: "fyi",
              label: "FYI",
              count: items.filter((item) => matches(item, "fyi")).length,
            },
          ]}
        />
        <div className="flex items-center gap-2 rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-[var(--vms-surface)] px-3 lg:w-72">
          <Search
            aria-hidden
            className="h-4 w-4 shrink-0 text-[var(--vms-ink-muted)]"
          />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search announcements…"
            aria-label="Search announcements"
            className="min-h-10 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[var(--vms-ink-muted)]"
          />
        </div>
      </div>

      <State query={query} rows={4}>
        {!filtered.length ? (
          <EmptyRow
            icon={Megaphone}
            title={
              search ? "No matching announcements" : "No announcements yet"
            }
            description={
              search
                ? "Try a different word, or clear the search to see every notice."
                : "Notices published for this Place will appear here."
            }
          />
        ) : (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:items-start">
            <ul className="min-w-0 space-y-2.5">
              {filtered.map((item) => {
                const badge = announcementBadge[announcementTone(item.priority)];
                const active = selected?.id === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      aria-current={active ? "true" : undefined}
                      className={cn(
                        "w-full rounded-xl border px-4 py-3.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]",
                        active
                          ? "border-[var(--vms-action)] bg-[var(--vms-surface)] shadow-[0_1px_2px_rgba(15,27,49,0.06)]"
                          : "border-[var(--vms-line)] bg-[var(--vms-surface)] hover:border-[var(--vms-line-strong)]",
                      )}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <Badge variant={badge}>
                          {announcementPriorityLabel(item.priority)}
                        </Badge>
                        <span className="shrink-0 text-[11px] text-[var(--vms-ink-muted)]">
                          {relative(item.published_at, site_timezone)}
                        </span>
                      </div>
                      <p className="mt-2 text-sm font-semibold text-[var(--vms-ink)]">
                        {item.title}
                      </p>
                      <p className="mt-1 line-clamp-2 text-xs leading-5 text-[var(--vms-ink-muted)]">
                        {item.body}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>

            {selected ? (
              <aside className="min-w-0 lg:sticky lg:top-4">
                <article
                  className={cn(surfaceClass, "px-4 py-4 sm:px-5 sm:py-5")}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant={
                        announcementBadge[
                          announcementTone(selected.priority)
                        ]
                      }
                    >
                      {announcementPriorityLabel(selected.priority)}
                    </Badge>
                    {selected.is_pinned ? (
                      <Badge variant="neutral">Pinned</Badge>
                    ) : null}
                  </div>
                  <h2 className="mt-2 text-lg font-semibold leading-6 tracking-[-0.01em] text-[var(--vms-ink)]">
                    {selected.title}
                  </h2>
                  <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
                    Published {formatDateTime(selected.published_at, site_timezone)} · by{" "}
                    {qualifiedPlaceName(place)} management
                  </p>
                  <div className="mt-4 space-y-3 border-t border-[var(--vms-line)] pt-4 text-sm leading-6 text-[var(--vms-ink)]">
                    {selected.body
                      .split(/\n{2,}/)
                      .filter(Boolean)
                      .map((paragraph, index) => (
                        <p
                          key={index}
                          className="whitespace-pre-wrap break-words"
                        >
                          {paragraph}
                        </p>
                      ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[var(--vms-ink)] underline underline-offset-4 lg:hidden"
                  >
                    Back to the list
                  </button>
                </article>
              </aside>
            ) : null}
          </div>
        )}
      </State>
    </div>
  );
}
