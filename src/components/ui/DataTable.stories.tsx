import { playStorySmoke } from "@/components/ui/storybook-play";
import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Building2, Download, Ellipsis, UserRound } from "lucide-react";

import { Avatar } from "./Avatar";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { DataTable, type Column } from "@dvmp-org/ui";
import { StatusBadge } from "./StatusBadge";

type PlaceRecord = {
  id: string;
  name: string;
  site: string;
  category: string;
  occupancy: string;
  status: "active" | "review" | "vacant";
  updated: string;
};

const places: PlaceRecord[] = [
  {
    id: "place-101",
    name: "Apartment 4B",
    site: "Lakeside Court",
    category: "Residential",
    occupancy: "Occupied",
    status: "active",
    updated: "Today",
  },
  {
    id: "place-102",
    name: "Suite 12",
    site: "Northstar Plaza",
    category: "Commercial",
    occupancy: "Occupied",
    status: "review",
    updated: "Yesterday",
  },
  {
    id: "place-103",
    name: "Room 208",
    site: "Harbour House",
    category: "Hospitality",
    occupancy: "Reserved",
    status: "active",
    updated: "Today",
  },
  {
    id: "place-104",
    name: "Apartment 9A",
    site: "Lakeside Court",
    category: "Residential",
    occupancy: "Vacant",
    status: "vacant",
    updated: "Dec 10",
  },
  {
    id: "place-105",
    name: "Studio 3",
    site: "Northstar Plaza",
    category: "Commercial",
    occupancy: "Occupied",
    status: "active",
    updated: "Dec 9",
  },
  {
    id: "place-106",
    name: "Room 116",
    site: "Harbour House",
    category: "Hospitality",
    occupancy: "Reserved",
    status: "review",
    updated: "Dec 8",
  },
  {
    id: "place-107",
    name: "Apartment 2C",
    site: "Lakeside Court",
    category: "Residential",
    occupancy: "Occupied",
    status: "active",
    updated: "Dec 7",
  },
];

const columns: Column<PlaceRecord>[] = [
  {
    key: "name",
    header: "Place",
    sortable: true,
    accessor: (row) => (
      <span className="font-medium text-[var(--vms-ink)]">{row.name}</span>
    ),
  },
  { key: "site", header: "Site", sortable: true, responsiveHide: "sm" },
  {
    key: "category",
    header: "Type",
    accessor: (row) => <Badge variant="neutral">{row.category}</Badge>,
    responsiveHide: "md",
  },
  { key: "occupancy", header: "Occupancy", sortable: true },
  {
    key: "status",
    header: "Status",
    accessor: (row) => (
      <StatusBadge
        tone={
          row.status === "active"
            ? "success"
            : row.status === "review"
              ? "warning"
              : "neutral"
        }
      >
        {row.status === "active"
          ? "Active"
          : row.status === "review"
            ? "Review"
            : "Vacant"}
      </StatusBadge>
    ),
  },
  { key: "updated", header: "Updated", sortable: true, mobileHide: true },
];

const meta = {
  play: playStorySmoke,
  title: "Patterns/Collections/Data table",
  component: DataTable,
  args: { data: [], columns: [] },
  // The component is generic: each screen supplies its own row model and
  // columns, while search, filtering, selection, and paging stay shared.
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "Use `DataTable<T>` for any collection model. Define the row shape for the screen, then map its fields to `Column<T>` entries. Keep the first column identifying the record, use `accessor` for formatted content such as photos and badges, and supply a concise `mobileSummary` when the desktop columns need a different small-screen layout. The examples below cover places, people, sites, and charges with the same table behavior.",
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof DataTable>;

export default meta;
type Story = StoryObj<typeof meta>;

function SelectableRegister() {
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set());

  return (
    <DataTable
      data={places}
      columns={columns}
      tableLabel="Places register"
      pageSize={5}
      pageSizeOptions={[5, 10, 20]}
      availableFilters={[
        {
          field: "category",
          label: "Type",
          type: "select",
          options: [
            { value: "Residential", label: "Residential" },
            { value: "Commercial", label: "Commercial" },
            { value: "Hospitality", label: "Hospitality" },
          ],
        },
        {
          field: "status",
          label: "Status",
          type: "select",
          options: [
            { value: "active", label: "Active" },
            { value: "review", label: "Review" },
            { value: "vacant", label: "Vacant" },
          ],
        },
      ]}
      selectable
      selectedRows={selectedRows}
      onSelectionChange={setSelectedRows}
      bulkActions={[
        {
          label: "Export selected",
          icon: Download,
          variant: "secondary",
          onClick: () => undefined,
        },
      ]}
      mobileSummary={(row) => (
        <div className="grid gap-1">
          <span className="font-semibold">{row.name}</span>
          <span>
            {row.site} · {row.occupancy}
          </span>
          <span>
            Status:{" "}
            {row.status === "active"
              ? "Active"
              : row.status === "review"
                ? "Review"
                : "Vacant"}
          </span>
        </div>
      )}
      urlStateKey={false}
    />
  );
}

export const Register: Story = {
  render: () => <SelectableRegister />,
  parameters: {
    docs: {
      description: {
        story:
          "A places register with filters, selectable rows, a bulk export action, and a mobile summary.",
      },
    },
  },
};

type ResidentRecord = {
  id: string;
  name: string;
  email: string;
  place: string;
  site: string;
  relationship: string;
  status: "active" | "invited" | "suspended";
  avatar: string;
};

const residents: ResidentRecord[] = [
  {
    id: "resident-201",
    name: "Ada Okafor",
    email: "ada.okafor@example.test",
    place: "Apartment 4B",
    site: "Lakeside Court",
    relationship: "Resident",
    status: "active",
    avatar:
      "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=96&h=96&q=80",
  },
  {
    id: "resident-202",
    name: "Tunde Adebayo",
    email: "tunde.adebayo@example.test",
    place: "Suite 12",
    site: "Northstar Plaza",
    relationship: "Tenant",
    status: "active",
    avatar:
      "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=96&h=96&q=80",
  },
  {
    id: "resident-203",
    name: "Zara Bello",
    email: "zara.bello@example.test",
    place: "Apartment 9A",
    site: "Lakeside Court",
    relationship: "Household member",
    status: "invited",
    avatar:
      "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=96&h=96&q=80",
  },
  {
    id: "resident-204",
    name: "Musa Danladi",
    email: "musa.danladi@example.test",
    place: "Room 208",
    site: "Harbour House",
    relationship: "Resident",
    status: "active",
    avatar:
      "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=96&h=96&q=80",
  },
  {
    id: "resident-205",
    name: "Nneka Eze",
    email: "nneka.eze@example.test",
    place: "Apartment 2C",
    site: "Lakeside Court",
    relationship: "Owner",
    status: "suspended",
    avatar:
      "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=96&h=96&q=80",
  },
];

const residentColumns: Column<ResidentRecord>[] = [
  {
    key: "name",
    header: "Person",
    sortable: true,
    sortValue: (row) => row.name,
    accessor: (row) => (
      <div className="flex min-w-52 items-center gap-3">
        <Avatar name={row.name} src={row.avatar} size="sm" />
        <div className="min-w-0">
          <p className="truncate font-medium text-[var(--vms-ink)]">
            {row.name}
          </p>
          <p className="truncate text-xs text-[var(--vms-ink-muted)]">
            {row.email}
          </p>
        </div>
      </div>
    ),
  },
  { key: "place", header: "Place", sortable: true },
  { key: "site", header: "Site", sortable: true, responsiveHide: "sm" },
  { key: "relationship", header: "Relationship", responsiveHide: "md" },
  {
    key: "status",
    header: "Status",
    accessor: (row) => (
      <StatusBadge
        tone={
          row.status === "active"
            ? "success"
            : row.status === "invited"
              ? "info"
              : "neutral"
        }
      >
        {row.status === "active"
          ? "Active"
          : row.status === "invited"
            ? "Invitation sent"
            : "Suspended"}
      </StatusBadge>
    ),
  },
  {
    key: "actions",
    header: "Actions",
    mobileHide: true,
    className: "w-12 text-right",
    accessor: () => (
      <Button variant="ghost" size="icon" aria-label="More person actions">
        <Ellipsis className="h-4 w-4" />
      </Button>
    ),
  },
];

export const PeopleDirectory: Story = {
  render: () => (
    <DataTable
      data={residents}
      columns={residentColumns}
      tableLabel="People directory"
      searchPlaceholder="Search people by name or email..."
      pageSize={5}
      availableFilters={[
        {
          field: "relationship",
          label: "Relationship",
          type: "select",
          options: [
            { value: "Resident", label: "Resident" },
            { value: "Tenant", label: "Tenant" },
            { value: "Household member", label: "Household member" },
            { value: "Owner", label: "Owner" },
          ],
        },
        {
          field: "status",
          label: "Status",
          type: "select",
          options: [
            { value: "active", label: "Active" },
            { value: "invited", label: "Invitation sent" },
            { value: "suspended", label: "Suspended" },
          ],
        },
      ]}
      mobileSummary={(row) => (
        <div className="flex items-center gap-3">
          <Avatar name={row.name} src={row.avatar} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{row.name}</p>
            <p className="truncate text-xs text-[var(--vms-ink-muted)]">
              {row.place} · {row.relationship}
            </p>
          </div>
          <StatusBadge
            tone={
              row.status === "active"
                ? "success"
                : row.status === "invited"
                  ? "info"
                  : "neutral"
            }
          >
            {row.status === "active"
              ? "Active"
              : row.status === "invited"
                ? "Invited"
                : "Suspended"}
          </StatusBadge>
        </div>
      )}
      urlStateKey={false}
    />
  ),
  parameters: {
    docs: {
      description: {
        story:
          "People rows pair a portrait and two lines of identity with a place relationship and status. Photo URLs are illustrative; the names and property records are fictional.",
      },
    },
  },
};

type SiteRecord = {
  id: string;
  name: string;
  location: string;
  places: number;
  people: number;
  manager: string;
  status: "operating" | "setup" | "paused";
};

const sites: SiteRecord[] = [
  {
    id: "site-301",
    name: "Lakeside Court",
    location: "Lekki, Lagos",
    places: 48,
    people: 126,
    manager: "Ada Okafor",
    status: "operating",
  },
  {
    id: "site-302",
    name: "Northstar Plaza",
    location: "Victoria Island, Lagos",
    places: 32,
    people: 54,
    manager: "Tunde Adebayo",
    status: "operating",
  },
  {
    id: "site-303",
    name: "Harbour House",
    location: "Ikoyi, Lagos",
    places: 21,
    people: 38,
    manager: "Zara Bello",
    status: "setup",
  },
  {
    id: "site-304",
    name: "Garden Mews",
    location: "Ikeja, Lagos",
    places: 16,
    people: 29,
    manager: "Musa Danladi",
    status: "paused",
  },
];

const siteColumns: Column<SiteRecord>[] = [
  {
    key: "name",
    header: "Site",
    sortable: true,
    accessor: (row) => (
      <div>
        <p className="font-medium text-[var(--vms-ink)]">{row.name}</p>
        <p className="text-xs text-[var(--vms-ink-muted)]">{row.location}</p>
      </div>
    ),
  },
  {
    key: "places",
    header: "Places",
    sortable: true,
    className: "text-right tabular-nums",
  },
  {
    key: "people",
    header: "People",
    sortable: true,
    className: "text-right tabular-nums",
    responsiveHide: "sm",
  },
  { key: "manager", header: "Site administrator", responsiveHide: "md" },
  {
    key: "status",
    header: "Status",
    accessor: (row) => (
      <StatusBadge
        tone={
          row.status === "operating"
            ? "success"
            : row.status === "setup"
              ? "warning"
              : "neutral"
        }
      >
        {row.status === "operating"
          ? "Operating"
          : row.status === "setup"
            ? "Setup"
            : "Paused"}
      </StatusBadge>
    ),
  },
];

export const SitePortfolio: Story = {
  args: {
    data: sites,
    columns: siteColumns,
    tableLabel: "Site portfolio",
    searchPlaceholder: "Search Sites...",
    pageSize: 5,
    enableCardView: false,
    urlStateKey: false,
  },
};

type ChargeRecord = {
  id: string;
  reference: string;
  description: string;
  person: string;
  place: string;
  amount: number;
  dueDate: string;
  status: "paid" | "due" | "overdue";
};

const charges: ChargeRecord[] = [
  {
    id: "charge-401",
    reference: "CHG-2026-0184",
    description: "December service charge",
    person: "Ada Okafor",
    place: "Apartment 4B",
    amount: 125000,
    dueDate: "Dec 05, 2026",
    status: "paid",
  },
  {
    id: "charge-402",
    reference: "CHG-2026-0191",
    description: "Water and utilities",
    person: "Tunde Adebayo",
    place: "Suite 12",
    amount: 42000,
    dueDate: "Dec 18, 2026",
    status: "due",
  },
  {
    id: "charge-403",
    reference: "CHG-2026-0198",
    description: "December service charge",
    person: "Zara Bello",
    place: "Apartment 9A",
    amount: 98000,
    dueDate: "Dec 07, 2026",
    status: "overdue",
  },
  {
    id: "charge-404",
    reference: "CHG-2026-0204",
    description: "Generator contribution",
    person: "Musa Danladi",
    place: "Room 208",
    amount: 18500,
    dueDate: "Dec 20, 2026",
    status: "due",
  },
  {
    id: "charge-405",
    reference: "CHG-2026-0210",
    description: "December service charge",
    person: "Nneka Eze",
    place: "Apartment 2C",
    amount: 125000,
    dueDate: "Dec 04, 2026",
    status: "overdue",
  },
];

const naira = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  maximumFractionDigits: 0,
});
const chargeColumns: Column<ChargeRecord>[] = [
  {
    key: "reference",
    header: "Charge",
    sortable: true,
    accessor: (row) => (
      <div>
        <p className="font-medium text-[var(--vms-ink)]">{row.description}</p>
        <p className="text-xs text-[var(--vms-ink-muted)]">{row.reference}</p>
      </div>
    ),
  },
  {
    key: "person",
    header: "Person",
    sortable: true,
    accessor: (row) => (
      <div>
        <p className="font-medium">{row.person}</p>
        <p className="text-xs text-[var(--vms-ink-muted)]">{row.place}</p>
      </div>
    ),
  },
  {
    key: "amount",
    header: "Amount",
    sortable: true,
    sortValue: (row) => row.amount,
    accessor: (row) => (
      <span className="font-medium tabular-nums">
        {naira.format(row.amount)}
      </span>
    ),
    className: "text-right",
  },
  { key: "dueDate", header: "Due date", sortable: true, responsiveHide: "sm" },
  {
    key: "status",
    header: "Status",
    accessor: (row) => (
      <StatusBadge
        tone={
          row.status === "paid"
            ? "success"
            : row.status === "overdue"
              ? "danger"
              : "warning"
        }
      >
        {row.status === "paid"
          ? "Paid"
          : row.status === "overdue"
            ? "Overdue"
            : "Due soon"}
      </StatusBadge>
    ),
  },
];

export const ChargesLedger: Story = {
  render: () => (
    <DataTable
      data={charges}
      columns={chargeColumns}
      tableLabel="Charges ledger"
      searchPlaceholder="Search charges by reference or person..."
      availableFilters={[
        {
          field: "status",
          label: "Payment status",
          type: "select",
          options: [
            { value: "paid", label: "Paid" },
            { value: "due", label: "Due soon" },
            { value: "overdue", label: "Overdue" },
          ],
        },
      ]}
      pageSize={5}
      enableCardView={false}
      urlStateKey={false}
    />
  ),
};

export const Loading: Story = {
  args: {
    data: [],
    columns,
    tableLabel: "Places register",
    isLoading: true,
    urlStateKey: false,
  },
};

export const EmptyCollection: Story = {
  args: {
    data: [],
    columns,
    tableLabel: "Places register",
    emptyMessage: "No places have been added to this Site yet.",
    emptyAction: <Button size="sm">Add a place</Button>,
    urlStateKey: false,
  },
};

export const StaleDataWithRetry: Story = {
  args: {
    data: places.slice(0, 3),
    columns,
    tableLabel: "Places register",
    isStale: true,
    staleMessage:
      "The latest refresh failed. Showing the last available records.",
    onRetry: () => undefined,
    urlStateKey: false,
  },
};

export const CollectionError: Story = {
  args: {
    data: [],
    columns,
    tableLabel: "Places register",
    errorMessage:
      "Places could not be loaded. Check your connection and retry.",
    onRetry: () => undefined,
    urlStateKey: false,
  },
};

export const CompactDensity: Story = {
  args: {
    data: places,
    columns,
    tableLabel: "Places register",
    initialDensity: "compact",
    enableCardView: false,
    urlStateKey: false,
  },
};

export const MobileCards: Story = {
  args: {
    data: places.slice(0, 4),
    columns,
    tableLabel: "Places register",
    renderCard: (row: PlaceRecord) => (
      <article className="space-y-3 rounded-lg border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-semibold">{row.name}</h3>
            <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
              {row.site}
            </p>
          </div>
          <Building2
            className="h-4 w-4 text-[var(--vms-ink-muted)]"
            aria-hidden="true"
          />
        </div>
        <div className="flex items-center justify-between gap-3">
          <Badge variant="neutral">{row.category}</Badge>
          <span className="inline-flex items-center gap-1 text-xs text-[var(--vms-ink-muted)]">
            <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
            {row.occupancy}
          </span>
        </div>
      </article>
    ),
    urlStateKey: false,
  },
};
