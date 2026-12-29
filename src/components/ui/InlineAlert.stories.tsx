import { playStorySmoke } from "@/components/ui/storybook-play";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { Button } from "./Button";
import { InlineAlert } from "./InlineAlert";

const meta = {
  play: playStorySmoke,
  title: "Feedback/Inline alert",
  component: InlineAlert,
  tags: ["autodocs"],
  args: {
    tone: "info",
    title: "Invitation sent",
    children: "An invitation was sent to the new site administrator.",
  },
  argTypes: { action: { control: false } },
} satisfies Meta<typeof InlineAlert>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  args: {
    tone: "danger",
  },
};

export const SemanticStates: Story = {
  render: () => (
    <div className="w-full max-w-2xl space-y-3">
      <InlineAlert tone="info" title="Review access details">
        Confirm the site and role before sending the invitation.
      </InlineAlert>
      <InlineAlert tone="success" title="Changes saved">
        The property settings are up to date.
      </InlineAlert>
      <InlineAlert tone="warning" title="Payment due soon">
        This charge is due in three days.
      </InlineAlert>
      <InlineAlert
        tone="danger"
        title="Could not save"
        action={
          <Button variant="secondary" size="sm">
            Try again
          </Button>
        }
      >
        Check your connection and retry.
      </InlineAlert>
    </div>
  ),
};
