import { playStorySmoke } from "@/components/ui/storybook-play";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { Badge } from "./Badge";

const meta = {
  play: playStorySmoke,
  title: "Atoms/Status/Badge",
  component: Badge,
  tags: ["autodocs"],
  args: { children: "Residential", variant: "default" },
  argTypes: {
    variant: {
      control: "select",
      options: [
        "default",
        "neutral",
        "info",
        "success",
        "warning",
        "danger",
        "secondary",
        "outline",
      ],
    },
  },
} satisfies Meta<typeof Badge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const SemanticVariants: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-2">
      <Badge>Residential</Badge>
      <Badge variant="info">Hospitality</Badge>
      <Badge variant="success">Verified</Badge>
      <Badge variant="warning">Pending</Badge>
      <Badge variant="danger">Expired</Badge>
      <Badge variant="outline">Mixed-use</Badge>
    </div>
  ),
};
