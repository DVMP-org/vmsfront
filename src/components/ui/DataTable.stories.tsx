import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Building2, Download, UserRound } from "lucide-react";

import { Badge } from "./Badge";
import { Button } from "./Button";
import { DataTable, type Column } from "./DataTable";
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
  { id: "place-101", name: "Apartment 4B", site: "Lakeside Court", category: "Residential", occupancy: "Occupied", status: "active", updated: "Today" },
  { id: "place-102", name: "Suite 12", site: "Northstar Plaza", category: "Commercial", occupancy: "Occupied", status: "review", updated: "Yesterday" },
  { id: "place-103", name: "Room 208", site: "Harbour House", category: "Hospitality", occupancy: "Reserved", status: "active", updated: "Today" },
  { id: "place-104", name: "Apartment 9A", site: "Lakeside Court", category: "Residential", occupancy: "Vacant", status: "vacant", updated: "Dec 10" },
  { id: "place-105", name: "Studio 3", site: "Northstar Plaza", category: "Commercial", occupancy: "Occupied", status: "active", updated: "Dec 9" },
  { id: "place-106", name: "Room 116", site: "Harbour House", category: "Hospitality", occupancy: "Reserved", status: "review", updated: "Dec 8" },
  { id: "place-107", name: "Apartment 2C", site: "Lakeside Court", category: "Residential", occupancy: "Occupied", status: "active", updated: "Dec 7" },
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
        tone={row.status === "active" ? "success" : row.status === "review" ? "warning" : "neutral"}
      >
        {row.status === "active" ? "Active" : row.status === "review" ? "Review" : "Vacant"}
      </StatusBadge>
    ),
  },
  { key: "updated", header: "Updated", sortable: true, mobileHide: true },
];

const meta = {
  title: "Atoms/Collections/Data table",
  component: DataTable,
  args: { data: [], columns: [] },
  parameters: { layout: "fullscreen" },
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
          <span>{row.site} · {row.occupancy}</span>
          <span>Status: {row.status === "active" ? "Active" : row.status === "review" ? "Review" : "Vacant"}</span>
        </div>
      )}
      urlStateKey={false}
    />
  );
}

export const Register: Story = {
  render: () => <SelectableRegister />,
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
    staleMessage: "The latest refresh failed. Showing the last available records.",
    onRetry: () => undefined,
    urlStateKey: false,
  },
};

export const CollectionError: Story = {
  args: {
    data: [],
    columns,
    tableLabel: "Places register",
    errorMessage: "Places could not be loaded. Check your connection and retry.",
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
            <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">{row.site}</p>
          </div>
          <Building2 className="h-4 w-4 text-[var(--vms-ink-muted)]" aria-hidden="true" />
        </div>
        <div className="flex items-center justify-between gap-3">
          <Badge variant="neutral">{row.category}</Badge>
          <span className="inline-flex items-center gap-1 text-xs text-[var(--vms-ink-muted)]"><UserRound className="h-3.5 w-3.5" aria-hidden="true" />{row.occupancy}</span>
        </div>
      </article>
    ),
    urlStateKey: false,
  },
};
