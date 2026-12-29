import { playStorySmoke } from "@/components/ui/storybook-play";
import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within, userEvent } from "storybook/test";

import { Button } from "@/components/ui/Button";
import {
  DataTable,
  type Column,
  type FilterConfig,
  type FilterDefinition,
} from "./DataTable";
import { DataTableMobileFilters } from "./DataTableMobileFilters";

type ChargeRow = {
  id: string;
  charge: string;
  place: string;
  status: string;
  due_date: string;
  charge_type: string;
};

const rows: ChargeRow[] = [
  {
    id: "1",
    charge: "Monthly service charge",
    place: "Harbour Court",
    status: "Scheduled",
    due_date: "2026-12-18",
    charge_type: "service",
  },
  {
    id: "2",
    charge: "Generator maintenance",
    place: "Marina House",
    status: "Paid",
    due_date: "2026-12-12",
    charge_type: "maintenance",
  },
  {
    id: "3",
    charge: "Water supply",
    place: "Harbour Court",
    status: "Scheduled",
    due_date: "2026-12-20",
    charge_type: "utility",
  },
  {
    id: "4",
    charge: "Security levy",
    place: "Palm Residence",
    status: "Paid",
    due_date: "2026-12-10",
    charge_type: "service",
  },
];

const columns: Column<ChargeRow>[] = [
  { key: "charge", header: "Charge", sortable: true },
  { key: "place", header: "Place", sortable: true },
  { key: "status", header: "Status" },
  { key: "due_date", header: "Due date", sortable: true },
];

const filters: FilterDefinition[] = [
  {
    field: "status",
    label: "Status",
    type: "select",
    options: [
      { value: "Scheduled", label: "Scheduled" },
      { value: "Paid", label: "Paid" },
      { value: "Void", label: "Void" },
    ],
  },
  {
    field: "place",
    label: "Place",
    type: "select",
    options: [
      { value: "Harbour Court", label: "Harbour Court" },
      { value: "Marina House", label: "Marina House" },
      { value: "Palm Residence", label: "Palm Residence" },
    ],
  },
  {
    field: "due_date",
    label: "Due date",
    type: "date-range",
  },
  {
    field: "charge_type",
    label: "Charge type",
    type: "select",
    options: [
      { value: "service", label: "Service" },
      { value: "utility", label: "Utility" },
      { value: "maintenance", label: "Maintenance" },
    ],
  },
];

const meta = {
  play: playStorySmoke,
  title: "Patterns/Data table/Filter bar",
  component: DataTable,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "Register filter standard: search and the two highest-use filters stay visible, additional criteria are grouped under More filters, and applied values remain removable below the toolbar. On narrow screens, Filters opens the same criteria in a drawer.",
      },
    },
  },
} satisfies Meta<typeof DataTable>;

export default meta;
type Story = StoryObj<typeof meta>;

const baseArgs = {
  data: rows,
  columns,
  tableLabel: "Charge schedules",
  searchable: true,
  searchPlaceholder: "Search charges, Places or payers",
  availableFilters: filters,
  urlStateKey: false as const,
  enableCardView: false,
  showPagination: false,
};

export const Default: Story = {
  args: baseArgs,
};

export const AppliedFilters: Story = {
  args: {
    ...baseArgs,
    initialSearch: "service",
    initialFilters: [
      { field: "status", operator: "eq", value: "Scheduled" },
      { field: "place", operator: "eq", value: "Harbour Court" },
      { field: "due_date", operator: "gte", value: "2026-12-01" },
      { field: "due_date", operator: "lte", value: "2026-12-31" },
      { field: "charge_type", operator: "eq", value: "service" },
    ] satisfies FilterConfig[],
  },
};

export const MoreFiltersExpanded: Story = {
  args: baseArgs,
  play: async ({ canvasElement }) => {
    await playStorySmoke({ canvasElement });
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByText("More filters"));
    await expect(canvas.getByText("Additional filters")).toBeVisible();
  },
};

export const NoResults: Story = {
  args: {
    ...baseArgs,
    initialSearch: "No matching charge",
    emptyMessage: "No schedules match these filters.",
  },
};

export const MobileDrawer: Story = {
  args: baseArgs,
  render: () => <MobileDrawerStory />,
};

function MobileDrawerStory() {
  const [open, setOpen] = useState(true);
  const [values, setValues] = useState<Record<string, string>>({
    status: "Scheduled",
    place: "Harbour Court",
  });
  const activeCount = filters.filter((filter) =>
    filter.type === "date-range"
      ? Boolean(values[`${filter.field}_from`] || values[`${filter.field}_to`])
      : Boolean(values[filter.field]),
  ).length;
  const renderFilterControl = (filter: FilterDefinition) => {
    if (filter.type === "select") {
      return (
        <label className="grid gap-1.5 text-sm font-medium" key={filter.field}>
          <span>{filter.label}</span>
          <select
            aria-label={`Filter by ${filter.label}`}
            value={values[filter.field] ?? ""}
            onChange={(event) =>
              setValues((current) => ({
                ...current,
                [filter.field]: event.target.value,
              }))
            }
            className="h-11 rounded-[var(--vms-radius-control)] border border-[var(--vms-line-strong)] bg-[var(--vms-surface)] px-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
          >
            <option value="">All {filter.label.toLowerCase()}</option>
            {filter.options?.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      );
    }

    if (filter.type === "date-range") {
      return (
        <fieldset className="grid gap-2" key={filter.field}>
          <legend className="text-sm font-medium">{filter.label}</legend>
          <div className="grid grid-cols-2 gap-3">
            {(["from", "to"] as const).map((edge) => (
              <label
                className="grid gap-1.5 text-xs text-[var(--vms-ink-muted)]"
                key={edge}
              >
                <span>{edge === "from" ? "From" : "To"}</span>
                <input
                  type="date"
                  aria-label={`Filter ${filter.label} ${edge}`}
                  value={values[`${filter.field}_${edge}`] ?? ""}
                  onChange={(event) =>
                    setValues((current) => ({
                      ...current,
                      [`${filter.field}_${edge}`]: event.target.value,
                    }))
                  }
                  className="h-11 rounded-[var(--vms-radius-control)] border border-[var(--vms-line-strong)] bg-[var(--vms-surface)] px-2 text-base text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                />
              </label>
            ))}
          </div>
        </fieldset>
      );
    }

    return (
      <label className="grid gap-1.5 text-sm font-medium" key={filter.field}>
        <span>{filter.label}</span>
        <input
          type="date"
          aria-label={`Filter by ${filter.label}`}
          value={values[filter.field] ?? ""}
          onChange={(event) =>
            setValues((current) => ({
              ...current,
              [filter.field]: event.target.value,
            }))
          }
          className="h-11 rounded-[var(--vms-radius-control)] border border-[var(--vms-line-strong)] bg-[var(--vms-surface)] px-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
        />
      </label>
    );
  };

  return (
    <div className="min-h-[34rem]">
      {!open ? (
        <Button variant="outline" onClick={() => setOpen(true)}>
          Open mobile filters
        </Button>
      ) : null}
      <DataTableMobileFilters
        isOpen={open}
        onClose={() => setOpen(false)}
        tableLabel="Charge schedules"
        availableFilters={filters}
        activeFilterCount={activeCount}
        hasActiveFilters={activeCount > 0}
        displayTotal={activeCount ? 2 : rows.length}
        renderFilterControl={renderFilterControl}
        onClearAll={() => setValues({})}
      />
    </div>
  );
}
