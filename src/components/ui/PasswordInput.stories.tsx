import { playStorySmoke } from "@/components/ui/storybook-play";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { Card, CardContent } from "./Card";
import { PasswordInput } from "./password-input";

const meta = {
  play: playStorySmoke,
  title: "Atoms/Forms/Password input",
  component: PasswordInput,
  args: { label: "Account password", autoComplete: "current-password" },
  tags: ["autodocs"],
} satisfies Meta<typeof PasswordInput>;

export default meta;
type Story = StoryObj<typeof meta>;

export const SensitiveField: Story = {
  render: (args) => (
    <div className="w-full max-w-md">
      <Card>
        <CardContent className="space-y-4 p-5">
          <div>
            <h2 className="text-sm font-semibold">Secure sign in</h2>
            <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
              Use the visibility control to check your entry before continuing.
            </p>
          </div>
          <PasswordInput {...args} placeholder="Enter your password" />
        </CardContent>
      </Card>
    </div>
  ),
};

export const InvalidPassword: Story = {
  args: { label: "New password", error: "Use at least 12 characters." },
  render: (args) => (
    <div className="w-full max-w-md">
      <PasswordInput {...args} />
    </div>
  ),
};
