import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

function BreadcrumbLabel({
  item,
  current,
  mobileTruncate,
}: {
  item: BreadcrumbItem;
  current: boolean;
  mobileTruncate: boolean;
}) {
  const className = cn(
    "truncate",
    mobileTruncate && "max-w-[68vw] sm:max-w-none",
    current && "font-medium text-[var(--vms-ink)]",
  );
  if (item.href && !current) {
    return (
      <Link
        href={item.href}
        className={cn(
          className,
          "rounded-sm hover:text-[var(--vms-ink)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]",
        )}
      >
        {item.label}
      </Link>
    );
  }
  return (
    <span className={className} aria-current={current ? "page" : undefined}>
      {item.label}
    </span>
  );
}

function BreadcrumbLink({
  item,
  current,
  className,
}: {
  item: BreadcrumbItem;
  current: boolean;
  className?: string;
}) {
  return (
    <li
      className={cn(
        "min-w-0 items-center gap-1.5",
        className ?? "inline-flex",
      )}
    >
      <ChevronRight className="h-3 w-3 shrink-0" aria-hidden="true" />
      <BreadcrumbLabel
        item={item}
        current={current}
        mobileTruncate={current}
      />
    </li>
  );
}

export function Breadcrumbs({
  items,
  className,
}: {
  items: BreadcrumbItem[];
  className?: string;
}) {
  if (!items.length) return null;
  const collapsed = items.length > 3;
  const lastIndex = items.length - 1;
  const middle = collapsed ? items.slice(1, lastIndex) : [];
  const last = items[lastIndex];

  return (
    <nav aria-label="Breadcrumb" className={cn("min-w-0", className)}>
      <ol className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-[var(--vms-ink-muted)]">
        <li className="inline-flex min-w-0 items-center gap-1.5">
          <BreadcrumbLabel
            item={items[0]}
            current={items.length === 1}
            mobileTruncate={false}
          />
        </li>
        {collapsed ? (
          <>
            <li className="inline-flex min-w-0 items-center gap-1.5 sm:hidden">
              <ChevronRight className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span aria-hidden="true">…</span>
            </li>
            {middle.map((item, index) => (
              <BreadcrumbLink
                key={`${item.label}:${index + 1}`}
                item={item}
                current={false}
                className="hidden sm:inline-flex"
              />
            ))}
          </>
        ) : (
          items.slice(1, -1).map((item, index) => (
            <BreadcrumbLink
              key={`${item.label}:${index + 1}`}
              item={item}
              current={false}
            />
          ))
        )}
        {items.length > 1 ? (
          <BreadcrumbLink item={last} current />
        ) : null}
      </ol>
    </nav>
  );
}
