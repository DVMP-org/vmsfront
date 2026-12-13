import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { Avatar } from "./Avatar";

const meta = {
  title: "Atoms/Identity/Avatar",
  component: Avatar,
  tags: ["autodocs"],
  args: { name: "Ada Okafor", size: "md", tone: "ink" },
  argTypes: {
    size: { control: "select", options: ["xs", "sm", "md", "lg"] },
    tone: { control: "select", options: ["ink", "coral", "info", "success", "warning"] },
  },
} satisfies Meta<typeof Avatar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const SizesAndFallbacks: Story = {
  render: () => (
    <div className="flex items-center gap-3">
      <Avatar name="Ada Okafor" size="xs" />
      <Avatar name="Sam Adeyemi" size="sm" tone="coral" />
      <Avatar name="Zara Bello" size="md" tone="info" />
      <Avatar name="Musa Danladi" size="lg" tone="success" />
      <Avatar name="" size="md" decorative />
    </div>
  ),
};
