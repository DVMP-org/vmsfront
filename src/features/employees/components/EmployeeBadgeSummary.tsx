import { BadgeCheck } from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import { formatDateTime, isPast } from "@/lib/datetime";
import { humanize } from "@/lib/strings";

import type { EmployeeBadge } from "../api";
import { employeeBadgeTypeLabel } from "../lib";

function badgeStatusVariant(status: string): "success" | "warning" | "neutral" {
  if (status === "active") return "success";
  if (status === "suspended") return "warning";
  return "neutral";
}

export function EmployeeBadgeSummary({
  credentials,
  timeZone = null,
}: {
  credentials: EmployeeBadge[];
  timeZone?: string | null;
}) {
  const activeCount = credentials.filter(
    (credential) => credential.status === "active",
  ).length;

  return (
    <section
      aria-labelledby="employee-badges-heading"
      className="space-y-3 rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="employee-badges-heading"
          className="flex items-center gap-2 text-base font-semibold text-[var(--vms-ink)]"
        >
          <BadgeCheck className="h-4 w-4" aria-hidden="true" />
          Employee badges
        </h2>
        <Badge variant={activeCount ? "success" : "neutral"}>
          {activeCount ? `${activeCount} active` : "None active"}
        </Badge>
      </div>

      {credentials.length ? (
        <ul className="space-y-2">
          {credentials.map((credential) => {
            const expired =
              credential.status === "active" &&
              Boolean(credential.expires_at) &&
              isPast(credential.expires_at);
            return (
              <li
                key={credential.id}
                className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] p-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">
                      {credential.label ||
                        employeeBadgeTypeLabel(credential.credential_type)}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--vms-ink-muted)]">
                      {employeeBadgeTypeLabel(credential.credential_type)} ·
                      Issued {formatDateTime(credential.issued_at, timeZone)}
                    </p>
                  </div>
                  <Badge variant={badgeStatusVariant(credential.status)}>
                    {humanize(credential.status)}
                  </Badge>
                </div>
                <p className="mt-1.5 text-xs text-[var(--vms-ink-muted)]">
                  {credential.expires_at
                    ? `Expires ${formatDateTime(credential.expires_at, timeZone)}`
                    : "No expiry"}
                  {credential.last_used_at
                    ? ` · Last used ${formatDateTime(credential.last_used_at, timeZone)}`
                    : ""}
                </p>
                {expired ? (
                  <Badge variant="warning" className="mt-2">
                    Expired
                  </Badge>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-[var(--vms-ink-muted)]">
          No badges issued.
        </p>
      )}
    </section>
  );
}
