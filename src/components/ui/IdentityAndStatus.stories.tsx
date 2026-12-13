import { playStorySmoke } from "@/components/ui/storybook-play";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { StatusBadge } from "./StatusBadge";

const meta = {
  play: playStorySmoke,
  title: "Atoms/Identity and status",
  component: StatusBadge,
  tags: ["autodocs"],
  args: { tone: "neutral", children: "Pending review" },
} satisfies Meta<typeof StatusBadge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Statuses: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-2">
      <StatusBadge tone="neutral">Draft</StatusBadge>
      <StatusBadge tone="info">In review</StatusBadge>
      <StatusBadge tone="success">Active</StatusBadge>
      <StatusBadge tone="warning">Payment due</StatusBadge>
      <StatusBadge tone="danger">Overdue</StatusBadge>
    </div>
  ),
};
