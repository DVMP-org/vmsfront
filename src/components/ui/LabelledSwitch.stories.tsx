import { playStorySmoke } from "@/components/ui/storybook-play";
import { useState, type ComponentProps } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { LabelledSwitch } from "./LabelledSwitch";

const meta = {
  play: playStorySmoke,
  title: "Atoms/Forms/Labelled switch",
  component: LabelledSwitch,
  tags: ["autodocs"],
  args: {
    id: "email-notifications",
    label: "Email notifications",
    description: "Receive updates when a maintenance request changes.",
    checked: true,
    onChange: () => undefined,
  },
  argTypes: { onChange: { control: false } },
} satisfies Meta<typeof LabelledSwitch>;

export default meta;
type Story = StoryObj<typeof meta>;

function InteractiveSwitch(
  props: Omit<ComponentProps<typeof LabelledSwitch>, "checked" | "onChange">,
) {
  const [checked, setChecked] = useState(true);
  return <LabelledSwitch {...props} checked={checked} onChange={setChecked} />;
}

export const Playground: Story = {
  render: (args) => <InteractiveSwitch {...args} />,
};

export const Disabled: Story = {
  args: { checked: false, disabled: true },
};
