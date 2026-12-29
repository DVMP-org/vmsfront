import { playStorySmoke } from "@/components/ui/storybook-play";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { ArrowRight, Plus, Trash2 } from "lucide-react";

import { Button } from "./Button";

const meta = {
  play: playStorySmoke,
  title: "Atoms/Actions/Button",
  component: Button,
  tags: ["autodocs"],
  args: {
    children: "Save changes",
    variant: "primary",
    size: "default",
  },
  argTypes: {
    variant: {
      control: "select",
      options: [
        "primary",
        "secondary",
        "outline",
        "ghost",
        "destructive",
        "destructive-outlined",
      ],
    },
    size: {
      control: "select",
      options: ["sm", "default", "md", "lg", "icon-sm", "icon", "icon-lg"],
    },
    leftNode: { control: false },
    rightNode: { control: false },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Hierarchy: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      <Button>Save changes</Button>
      <Button variant="secondary">Cancel</Button>
      <Button variant="ghost">View details</Button>
      <Button
        variant="destructive"
        leftNode={<Trash2 size={16} aria-hidden="true" />}
      >
        Remove access
      </Button>
    </div>
  ),
};

export const Sizes: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      <Button size="sm">Compact</Button>
      <Button size="default">Default</Button>
      <Button size="md">Medium</Button>
      <Button size="lg">Touch</Button>
      <Button size="icon" aria-label="Add person" tooltip="Add person">
        <Plus size={18} aria-hidden="true" />
      </Button>
      <Button
        variant="secondary"
        rightNode={<ArrowRight size={16} aria-hidden="true" />}
      >
        Continue
      </Button>
    </div>
  ),
};

export const States: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      <Button>Ready</Button>
      <Button disabled>Disabled</Button>
      <Button isLoading loadingLabel="Saving changes">
        Save changes
      </Button>
    </div>
  ),
};
