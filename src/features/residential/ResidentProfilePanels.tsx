import Link from "next/link";
import { Building2, CalendarDays, Mail, UsersRound } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { formatDate } from "@/lib/datetime";
import { humanize } from "@/lib/strings";
import type { WorkspaceRelationship } from "@/types";

export function ResidentOverview({
  resident,
  siteName,
  timezone,
}: {
  resident: WorkspaceRelationship;
  siteName: string;
  timezone?: string | null;
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <InfoCard
        icon={<Building2 className="size-4" aria-hidden />}
        title="Site and place"
      >
        <InfoRow label="Site" value={siteName} />
        <InfoRow label="Place" value={resident.place.name} />
        <InfoRow label="Party role" value={humanize(resident.role)} />
        <InfoRow
          label="Relationship status"
          value={humanize(resident.status)}
        />
      </InfoCard>
      <InfoCard
        icon={<CalendarDays className="size-4" aria-hidden />}
        title="Occupancy dates"
      >
        <InfoRow
          label="Started"
          value={
            resident.effective_from
              ? formatDate(resident.effective_from, timezone)
              : "Not recorded"
          }
        />
        <InfoRow
          label="Ended"
          value={
            resident.effective_to
              ? formatDate(resident.effective_to, timezone)
              : resident.status === "active"
                ? "Ongoing"
                : "Not recorded"
          }
        />
        <InfoRow
          label="Last record update"
          value={formatDate(resident.updated_at, timezone)}
        />
      </InfoCard>
      <InfoCard icon={<Mail className="size-4" aria-hidden />} title="Contact">
        <InfoRow
          label="Email"
          value={resident.party.email || "No email recorded"}
          href={
            resident.party.email ? `mailto:${resident.party.email}` : undefined
          }
        />
        <InfoRow
          label="Account"
          value={resident.party.is_active ? "Active" : "Inactive"}
        />
      </InfoCard>
      <InfoCard
        icon={<UsersRound className="size-4" aria-hidden />}
        title="Resident record"
      >
        <p className="text-sm leading-6 text-[var(--vms-ink-muted)]">
          This profile is based on the resident’s Place relationship at the
          selected Site. Access, invitations, requests, maintenance and
          acknowledgements are loaded from their party record.
        </p>
        <InfoRow
          label="Guest / resident account"
          value={
            resident.party.is_active ? "Provisioned and active" : "Not active"
          }
        />
      </InfoCard>
    </div>
  );
}

export function ResidentSiteContext({
  resident,
  siteName,
  timezone,
  household,
  isLoading,
  isError,
  onRetry,
}: {
  resident: WorkspaceRelationship;
  siteName: string;
  timezone?: string | null;
  household: WorkspaceRelationship[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}) {
  const householdRows = household.map((member) => ({
    ...member,
    resident_name: member.party.display_name,
  }));
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(280px,0.75fr)]">
      <InfoCard
        icon={<Building2 className="size-4" aria-hidden />}
        title="Current Site relationship"
      >
        <InfoRow label="Site" value={siteName} />
        <InfoRow label="Assigned place" value={resident.place.name} />
        <InfoRow label="Role" value={humanize(resident.role)} />
        <InfoRow label="Status" value={humanize(resident.status)} />
        <InfoRow
          label="Move-in"
          value={
            resident.effective_from
              ? formatDate(resident.effective_from, timezone)
              : "Not recorded"
          }
        />
        <InfoRow
          label="Move-out"
          value={
            resident.effective_to
              ? formatDate(resident.effective_to, timezone)
              : "Ongoing"
          }
        />
      </InfoCard>
      <InfoCard
        icon={<UsersRound className="size-4" aria-hidden />}
        title="Current household"
      >
        {isLoading ? (
          <p role="status" className="text-sm text-[var(--vms-ink-muted)]">
            Loading household…
          </p>
        ) : isError ? (
          <InlineAlert
            tone="danger"
            title="Household could not be loaded"
            action={
              <Button variant="outline" size="sm" onClick={onRetry}>
                Retry
              </Button>
            }
          />
        ) : household.length ? (
          <DataTable
            data={householdRows}
            tableLabel="Current household members"
            searchPlaceholder="Search household members"
            pageSize={10}
            enableCardView={false}
            availableFilters={[
              {
                field: "role",
                label: "Relationship",
                type: "select",
                options: [
                  ...new Set(household.map((member) => member.role)),
                ].map((value) => ({ value, label: humanize(value) })),
              },
            ]}
            columns={
              [
                {
                  key: "resident_name",
                  header: "Resident",
                  sortable: true,
                  accessor: (member) => (
                    <Link
                      className="font-semibold text-[var(--vms-action)] hover:underline"
                      href={`/admin/residential/occupancies/${encodeURIComponent(member.id)}`}
                    >
                      {member.party.display_name}
                    </Link>
                  ),
                },
                {
                  key: "role",
                  header: "Relationship",
                  sortable: true,
                  accessor: (member) => humanize(member.role),
                },
                {
                  key: "status",
                  header: "Status",
                  sortable: true,
                  accessor: (member) => humanize(member.status),
                },
                {
                  key: "effective_from",
                  header: "Since",
                  sortable: true,
                  accessor: (member) =>
                    member.effective_from
                      ? formatDate(member.effective_from, timezone)
                      : "Not recorded",
                },
              ] satisfies Column<(typeof householdRows)[number]>[]
            }
          />
        ) : (
          <p className="text-sm text-[var(--vms-ink-muted)]">
            No active household relationships are recorded for this place.
          </p>
        )}
      </InfoCard>
    </div>
  );
}

export function InfoCard({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4 sm:p-5">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <span className="text-[var(--vms-action)]">{icon}</span>
        {title}
      </h3>
      <div className="space-y-2">{children}</div>
    </section>
  );
}
function InfoRow({
  label,
  value,
  href,
}: {
  label: string;
  value: string;
  href?: string;
}) {
  return (
    <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-b border-[var(--vms-line)] py-2 last:border-0">
      <dt className="text-xs font-medium text-[var(--vms-ink-muted)]">
        {label}
      </dt>
      <dd className="text-right text-sm font-medium">
        {href ? (
          <a href={href} className="break-all underline underline-offset-2">
            {value}
          </a>
        ) : (
          value
        )}
      </dd>
    </div>
  );
}
export function EmptyPanel({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-lg border border-dashed border-[var(--vms-line)] px-4 py-8 text-center text-sm text-[var(--vms-ink-muted)]">
      {children}
    </p>
  );
}
