import { playStorySmoke } from "@/components/ui/storybook-play";
import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { Badge } from "./Badge";
import { FilterBar } from "./FilterBar";
import { PaginationBar } from "./PaginationBar";
import { SearchableSelect } from "./SearchableSelect";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "./Table";

const sites = [
  { value: "lakeside", label: "Lakeside Court" },
  { value: "northstar", label: "Northstar Plaza" },
  { value: "harbour", label: "Harbour House" },
];

const meta = {
  play: playStorySmoke,
  title: "Atoms/Collections/Collection controls",
  component: FilterBar,
  args: { children: null },
  tags: ["autodocs"],
} satisfies Meta<typeof FilterBar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Filters: Story = {
  render: () => <FilterExamples />,
};

function FilterExamples() {
  const [site, setSite] = useState<string | undefined>("lakeside");
  const [status, setStatus] = useState("active");

  return (
    <div className="w-full max-w-4xl space-y-5">
      <FilterBar
        activeCount={2}
        onClear={() => {
          setSite(undefined);
          setStatus("");
        }}
      >
        <div className="w-full max-w-xs">
          <SearchableSelect
            aria-label="Filter by Site"
            value={site}
            onChange={setSite}
            options={sites}
            placeholder="All Sites"
          />
        </div>
        <label className="sr-only" htmlFor="collection-status">
          Status
        </label>
        <select
          id="collection-status"
          className="min-h-10 rounded-[var(--vms-radius-control)] border border-[var(--vms-line-strong)] bg-[var(--vms-surface)] px-3 text-sm text-[var(--vms-ink)]"
          value={status}
          onChange={(event) => setStatus(event.target.value)}
        >
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="review">In review</option>
          <option value="vacant">Vacant</option>
        </select>
      </FilterBar>
      <p className="text-sm text-[var(--vms-ink-muted)]">
        Searchable single and native select controls used in collection filters.
      </p>
    </div>
  );
}

export const MultiSelect: Story = {
  render: () => <MultiSelectExample />,
};

function MultiSelectExample() {
  const [selected, setSelected] = useState<string[]>(["residential"]);

  return (
    <div className="w-full max-w-md space-y-2">
      <label className="text-sm font-semibold text-[var(--vms-ink)]">
        Operating types
      </label>
      <SearchableSelect
        aria-label="Operating types"
        isMulti
        value={selected}
        onChange={setSelected}
        options={[
          { value: "residential", label: "Residential" },
          { value: "commercial", label: "Commercial" },
          { value: "hospitality", label: "Hospitality" },
        ]}
      />
    </div>
  );
}

export const Pagination: Story = {
  render: () => <PaginationExample />,
};

function PaginationExample() {
  const [page, setPage] = useState(2);

  return (
    <div className="w-full max-w-4xl">
      <PaginationBar
        page={page}
        pageSize={10}
        total={48}
        totalPages={5}
        resourceLabel="places"
        onChange={setPage}
      />
    </div>
  );
}

export const TablePrimitives: Story = {
  render: () => (
    <div className="w-full max-w-4xl overflow-hidden rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4">
      <Table aria-label="Site occupancy summary">
        <TableHeader>
          <TableRow>
            <TableHead>Site</TableHead>
            <TableHead>Places</TableHead>
            <TableHead>Occupancy</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell className="font-medium">Lakeside Court</TableCell>
            <TableCell>48</TableCell>
            <TableCell>92%</TableCell>
            <TableCell>
              <Badge variant="success">Active</Badge>
            </TableCell>
          </TableRow>
          <TableRow>
            <TableCell className="font-medium">Northstar Plaza</TableCell>
            <TableCell>26</TableCell>
            <TableCell>81%</TableCell>
            <TableCell>
              <Badge variant="warning">Review</Badge>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </div>
  ),
};

export const ScrollableTableRegion: Story = {
  render: () => (
    <div className="w-full max-w-sm rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4">
      <Table
        aria-label="Branding themes comparison"
        scrollLabel="Branding themes"
        scrollHint="Scroll horizontally to compare theme colours, status and dates."
        className="min-w-[640px]"
      >
        <TableHeader>
          <TableRow>
            <TableHead>Theme</TableHead>
            <TableHead>Primary colour</TableHead>
            <TableHead>Accent colour</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell className="font-medium">Harbour palette</TableCell>
            <TableCell>#1F2937</TableCell>
            <TableCell>#C2410C</TableCell>
            <TableCell>
              <Badge variant="success">Active</Badge>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </div>
  ),
};
