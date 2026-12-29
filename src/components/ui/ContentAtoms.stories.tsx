import { playStorySmoke } from "@/components/ui/storybook-play";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "./Card";

const meta = {
  play: playStorySmoke,
  title: "Atoms/Content",
  component: Card,
  tags: ["autodocs"],
} satisfies Meta<typeof Card>;

export default meta;
type Story = StoryObj<typeof meta>;

export const CardStructure: Story = {
  render: () => (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>Site details</CardTitle>
        <CardDescription>Current operating context</CardDescription>
      </CardHeader>
      <CardContent>
        <dl className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-[var(--vms-ink-muted)]">Property</dt>
            <dd className="mt-1 font-medium">Lakeside Court</dd>
          </div>
          <div>
            <dt className="text-[var(--vms-ink-muted)]">Places</dt>
            <dd className="mt-1 font-medium tabular-nums">48</dd>
          </div>
        </dl>
      </CardContent>
    </Card>
  ),
};
