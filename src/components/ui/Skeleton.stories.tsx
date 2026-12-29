import { playStorySmoke } from "@/components/ui/storybook-play";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import {
  CardSkeleton,
  PageSkeleton,
  Skeleton,
  TableSkeleton,
} from "./Skeleton";

const meta = {
  play: playStorySmoke,
  title: "Feedback/Skeleton",
  component: Skeleton,
  tags: ["autodocs"],
  args: { className: "h-4 w-36" },
} satisfies Meta<typeof Skeleton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Line: Story = {};

export const RegisterRows: Story = {
  render: () => (
    <div
      className="w-full max-w-xl space-y-4 rounded-lg border border-[var(--vms-line)] bg-white p-5"
      aria-busy="true"
      aria-label="Loading site records"
    >
      <Skeleton className="h-4 w-36" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-4/5" />
      <Skeleton className="h-10 w-2/3" />
    </div>
  ),
};

export const CardLoading: Story = {
  render: () => (
    <div className="w-full max-w-sm">
      <CardSkeleton />
    </div>
  ),
};

export const TableLoading: Story = {
  render: () => (
    <div className="w-full max-w-xl">
      <TableSkeleton rows={4} />
    </div>
  ),
};

export const PageLoading: Story = {
  render: () => (
    <div className="w-full max-w-5xl">
      <PageSkeleton label="Loading the Site dashboard" />
    </div>
  ),
};
