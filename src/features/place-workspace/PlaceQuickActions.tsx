import Link from "next/link";
import { ArrowRight, type LucideIcon } from "lucide-react";

export type PlaceQuickAction = {
  href: string;
  icon: LucideIcon;
  title: string;
  detail: string;
};

export function PlaceQuickActions({
  items,
}: {
  items: readonly PlaceQuickAction[];
}) {
  if (!items.length) return null;

  return (
    <nav
      aria-label="Quick actions"
      className="grid overflow-hidden rounded-2xl border border-[var(--vms-line)] bg-white shadow-sm sm:grid-cols-2 xl:grid-cols-4"
    >
      {items.map(({ href, icon: Icon, title, detail }) => (
        <Link
          key={href}
          href={href}
          className="group flex min-h-[81px] min-w-0 items-center gap-3 border-b border-[var(--vms-line)] px-4 py-3 transition hover:bg-[var(--vms-coral-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--vms-focus)] sm:[&:nth-child(even)]:border-l xl:border-b-0 xl:[&:not(:first-child)]:border-l"
        >
          <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-[var(--vms-coral-soft)] text-[var(--vms-coral)]">
            <Icon aria-hidden className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-[var(--vms-ink)]">
              {title}
            </span>
            <span className="mt-0.5 block truncate text-xs text-[var(--vms-ink-muted)]">
              {detail}
            </span>
          </span>
          <ArrowRight
            aria-hidden
            className="size-4 shrink-0 text-[var(--vms-ink)] transition group-hover:translate-x-0.5"
          />
        </Link>
      ))}
    </nav>
  );
}
