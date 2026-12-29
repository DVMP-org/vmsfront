import { playStorySmoke } from "@/components/ui/storybook-play";
import { useState, type ComponentProps } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { SearchField } from "./SearchField";

const meta = {
  play: playStorySmoke,
  title: "Atoms/Forms/Search field",
  component: SearchField,
  tags: ["autodocs"],
  args: {
    value: "",
    onValueChange: () => undefined,
    label: "Search properties",
    placeholder: "Search properties…",
    shortcut: "⌘ K",
  },
  argTypes: { value: { control: false }, onValueChange: { control: false } },
} satisfies Meta<typeof SearchField>;

export default meta;
type Story = StoryObj<typeof meta>;

function SearchDemo(
  args: Omit<ComponentProps<typeof SearchField>, "value" | "onValueChange">,
) {
  const [value, setValue] = useState("");
  return <SearchField {...args} value={value} onValueChange={setValue} />;
}

export const Playground: Story = {
  render: (args) => <SearchDemo {...args} />,
};

export const WithValue: Story = {
  render: (args) => <SearchDemo {...args} />,
  args: {
    label: "Search people",
    placeholder: "Name or email",
    shortcut: undefined,
  },
};
