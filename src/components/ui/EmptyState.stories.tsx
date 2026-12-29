import { playStorySmoke } from "@/components/ui/storybook-play";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { EmptyState } from "./EmptyState";

const meta = {
  play: playStorySmoke,
  title: "Feedback/Empty state",
  component: EmptyState,
  tags: ["autodocs"],
  args: {
    title: "No access requests yet",
    description: "New guest and contractor requests will appear here.",
    illustration: "access",
  },
  argTypes: { action: { control: false }, icon: { control: false } },
} satisfies Meta<typeof EmptyState>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const FirstUse: Story = {
  args: {
    title: "Add your first property",
    description:
      "Create a Site to organize its Places, people, and operations.",
    illustration: "property",
  },
};
