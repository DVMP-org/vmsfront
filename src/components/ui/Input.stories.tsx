import { playStorySmoke } from "@/components/ui/storybook-play";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { Input } from "./Input";

const meta = {
  play: playStorySmoke,
  title: "Atoms/Forms/Input",
  component: Input,
  tags: ["autodocs"],
  args: {
    label: "Property name",
    placeholder: "e.g. Northview Apartments",
    description: "Use the name residents and staff recognize.",
    status: "default",
  },
  argTypes: {
    status: {
      control: "select",
      options: ["default", "error", "loading", "prefilled", "neutral"],
    },
    leftNode: { control: false },
    rightNode: { control: false },
    icon: { control: false },
  },
} satisfies Meta<typeof Input>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Validation: Story = {
  render: () => (
    <div className="w-full max-w-md space-y-5">
      <Input
        label="Email address"
        type="email"
        placeholder="name@example.com"
      />
      <Input
        label="Site name"
        defaultValue="Lakeside Court"
        status="prefilled"
      />
      <Input
        label="Access code"
        defaultValue="12"
        error="Enter the full six-digit code."
      />
      <Input label="Search records" placeholder="Search" status="neutral" />
    </div>
  ),
};

export const Disabled: Story = {
  args: {
    label: "Organization",
    defaultValue: "Northstar Property Group",
    disabled: true,
  },
};
