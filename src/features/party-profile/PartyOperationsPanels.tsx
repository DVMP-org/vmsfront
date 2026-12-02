import Link from "next/link";

import { DataTable, type Column } from "@/components/ui/DataTable";
import type { Passage } from "@/features/checkpoints/api";
import type { PartyDocumentAcknowledgement } from "@/features/documents/types";
import type { GuestServiceRequest } from "@/features/hospitality/contracts";
import type { VisitAuthorization } from "@/features/access-journey/api";
import type { MaintenanceRequest } from "@/features/maintenance/api";
import { formatDate, formatDateTime } from "@/lib/datetime";
import { humanize } from "@/lib/strings";

export function EmptyActivity({ message }: { message: string }) {
  return (
    <p className="rounded-lg border border-dashed border-[var(--vms-line)] px-4 py-8 text-center text-sm text-[var(--vms-ink-muted)]">
      {message}
    </p>
  );
}

function ActivityTable<T extends Record<string, any>>({
  items,
  columns,
  label,
  search,
  filters,
}: {
  items: T[];
  columns: Column<T>[];
  label: string;
  search: string;
  filters?: Array<{
    field: string;
    label: string;
    type: "select";
    options: Array<{ value: string; label: string }>;
  }>;
}) {
  if (!items.length)
    return (
      <EmptyActivity
        message={`No ${label.toLowerCase()} are recorded for this party.`}
      />
    );
  return (
    <DataTable
      data={items}
      columns={columns}
      tableLabel={label}
      searchPlaceholder={search}
      availableFilters={filters}
      pageSize={10}
      enableCardView={false}
    />
  );
}

export function InvitationRows({
  items,
  siteTimezone,
}: {
  items: VisitAuthorization[];
  siteTimezone?: string | null;
}) {
  const rows = items.map((item) => ({
    ...item,
    guest_names:
      item.guests.map((guest) => guest.display_name_snapshot).join(", ") ||
      item.code,
  }));
  const columns: Column<(typeof rows)[number]>[] = [
    {
      key: "guest_names",
      header: "Guest / invitation",
      sortable: true,
      accessor: (item) => (
        <Link
          className="font-semibold text-[var(--vms-action)] hover:underline"
          href={`/admin/invitations/${item.id}`}
        >
          {item.guests.map((guest) => guest.display_name_snapshot).join(", ") ||
            item.code}
        </Link>
      ),
    },
    {
      key: "place",
      header: "Destination",
      sortable: true,
      accessor: (item) => item.destination_place.name,
    },
    {
      key: "purpose",
      header: "Purpose",
      sortable: true,
      accessor: (item) => item.purpose || "Not recorded",
    },
    {
      key: "status",
      header: "Status",
      sortable: true,
      accessor: (item) => humanize(item.display_status || item.status),
    },
    {
      key: "valid_to",
      header: "Valid through",
      sortable: true,
      accessor: (item) => formatDate(item.valid_to, siteTimezone),
    },
  ];
  return (
    <ActivityTable
      items={rows}
      columns={columns}
      label="Guest invitations"
      search="Search guest, destination, purpose or status"
      filters={[
        {
          field: "status",
          label: "Status",
          type: "select",
          options: [...new Set(items.map((item) => item.status))].map(
            (value) => ({ value, label: humanize(value) }),
          ),
        },
      ]}
    />
  );
}

export function MovementRows({
  items,
  siteTimezone,
}: {
  items: Passage[];
  siteTimezone?: string | null;
}) {
  const columns: Column<Passage>[] = [
    {
      key: "direction",
      header: "Movement",
      sortable: true,
      accessor: (item) => (
        <Link
          className="font-semibold text-[var(--vms-action)] hover:underline"
          href={`/admin/passages/${item.id}`}
        >
          {humanize(item.direction)} · {item.gate_name || "Checkpoint"}
        </Link>
      ),
    },
    {
      key: "gate_name",
      header: "Checkpoint",
      sortable: true,
      accessor: (item) => item.gate_name || "Checkpoint",
    },
    {
      key: "place",
      header: "Place",
      sortable: true,
      accessor: (item) => item.place_name || "Site",
    },
    {
      key: "outcome",
      header: "Outcome",
      sortable: true,
      accessor: (item) => humanize(item.outcome),
    },
    {
      key: "occurred_at",
      header: "Recorded",
      sortable: true,
      accessor: (item) => formatDateTime(item.occurred_at, siteTimezone),
    },
  ];
  return (
    <ActivityTable
      items={items}
      columns={columns}
      label="Access movements"
      search="Search gate, place, direction or outcome"
      filters={[
        {
          field: "outcome",
          label: "Outcome",
          type: "select",
          options: [...new Set(items.map((item) => item.outcome))].map(
            (value) => ({ value, label: humanize(value) }),
          ),
        },
      ]}
    />
  );
}

export function ServiceRequestRows({
  items,
  domain,
  siteTimezone,
}: {
  items: Array<GuestServiceRequest | MaintenanceRequest>;
  domain: "residential" | "hospitality";
  siteTimezone?: string | null;
}) {
  const columns: Column<GuestServiceRequest | MaintenanceRequest>[] = [
    {
      key: domain === "hospitality" ? "request_text" : "title",
      header: "Request",
      sortable: true,
      accessor: (item) => {
        const title = "request_text" in item ? item.request_text : item.title;
        const href =
          "request_text" in item
            ? `/admin/hospitality/service-requests?request=${encodeURIComponent(item.id)}`
            : `/admin/residential/maintenance?issue=${encodeURIComponent(item.id)}`;
        return (
          <Link
            className="font-semibold text-[var(--vms-action)] hover:underline"
            href={href}
          >
            {title}
          </Link>
        );
      },
    },
    {
      key: "place",
      header: "Place",
      sortable: true,
      accessor: (item) =>
        "request_text" in item
          ? item.place_name || "Guest stay"
          : item.place.name,
    },
    {
      key: "status",
      header: "Status",
      sortable: true,
      accessor: (item) => humanize(item.status),
    },
    {
      key: "created_at",
      header: "Reported",
      sortable: true,
      accessor: (item) => formatDateTime(item.created_at, siteTimezone),
    },
  ];
  return (
    <ActivityTable
      items={items}
      columns={columns}
      label={
        domain === "hospitality"
          ? "Guest service requests"
          : "Resident service requests"
      }
      search="Search request, place or status"
      filters={[
        {
          field: "status",
          label: "Status",
          type: "select",
          options: [...new Set(items.map((item) => item.status))].map(
            (value) => ({ value, label: humanize(value) }),
          ),
        },
      ]}
    />
  );
}

export function MaintenanceRows({
  items,
  siteTimezone,
}: {
  items: MaintenanceRequest[];
  siteTimezone?: string | null;
}) {
  const columns: Column<MaintenanceRequest>[] = [
    {
      key: "title",
      header: "Maintenance request",
      sortable: true,
      accessor: (item) => (
        <Link
          className="font-semibold text-[var(--vms-action)] hover:underline"
          href={`/admin/residential/maintenance?issue=${encodeURIComponent(item.id)}`}
        >
          {item.title}
        </Link>
      ),
    },
    {
      key: "place",
      header: "Place",
      sortable: true,
      accessor: (item) => item.place.name,
    },
    {
      key: "priority",
      header: "Priority",
      sortable: true,
      accessor: (item) => humanize(item.priority),
    },
    {
      key: "status",
      header: "Status",
      sortable: true,
      accessor: (item) => humanize(item.status),
    },
    {
      key: "created_at",
      header: "Reported",
      sortable: true,
      accessor: (item) => formatDate(item.created_at, siteTimezone),
    },
  ];
  return (
    <ActivityTable
      items={items}
      columns={columns}
      label="Maintenance requests"
      search="Search title, place, priority or status"
      filters={[
        {
          field: "status",
          label: "Status",
          type: "select",
          options: [...new Set(items.map((item) => item.status))].map(
            (value) => ({ value, label: humanize(value) }),
          ),
        },
      ]}
    />
  );
}

export function DocumentRows({
  items,
  siteTimezone,
}: {
  items: PartyDocumentAcknowledgement[];
  siteTimezone?: string | null;
}) {
  const columns: Column<PartyDocumentAcknowledgement>[] = [
    {
      key: "document_title",
      header: "Document",
      sortable: true,
      accessor: (item) => (
        <Link
          className="font-semibold text-[var(--vms-action)] hover:underline"
          href={`/admin/documents?document_id=${encodeURIComponent(item.document_id)}`}
        >
          {item.document_title}
        </Link>
      ),
    },
    {
      key: "category",
      header: "Category",
      sortable: true,
      accessor: (item) => humanize(item.category),
    },
    { key: "status", header: "Status", accessor: () => "Acknowledged" },
    {
      key: "acknowledged_at",
      header: "Acknowledged",
      sortable: true,
      accessor: (item) => formatDateTime(item.acknowledged_at, siteTimezone),
    },
  ];
  return (
    <ActivityTable
      items={items}
      columns={columns}
      label="Acknowledged documents"
      search="Search document or category"
    />
  );
}
