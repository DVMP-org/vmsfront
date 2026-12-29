import { playStorySmoke } from "@/components/ui/storybook-play";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { Checkbox } from "./Checkbox";

const meta = {
  play: playStorySmoke,
  title: "Atoms/Forms/Checkbox",
  component: Checkbox,
  tags: ["autodocs"],
  args: {
    label: "Send an access update",
    description: "Notify the assigned site administrator after saving.",
  },
} satisfies Meta<typeof Checkbox>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const States: Story = {
  render: () => (
    <div className="space-y-2">
      <Checkbox label="Include archived records" />
      <Checkbox
        label="Remember this filter"
        defaultChecked
        description="Saved for this browser session."
      />
      <Checkbox
        label="Billing access"
        disabled
        description="Ask an organization administrator to change this."
      />
    </div>
  ),
};

export const CompactRows: Story = {
  render: () => (
    <div className="w-full max-w-sm space-y-1 p-4">
      <Checkbox
        compact
        label="Stay arrival updates"
        description="Notify the front desk when a guest checks in."
        defaultChecked
      />
      <Checkbox
        compact
        label="Housekeeping handover"
        description="Send room readiness changes at shift change."
      />
    </div>
  ),
};
