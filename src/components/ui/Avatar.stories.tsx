import { playStorySmoke } from "@/components/ui/storybook-play";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { Avatar } from "./Avatar";

const meta = {
  play: playStorySmoke,
  title: "Atoms/Identity/Avatar",
  component: Avatar,
  tags: ["autodocs"],
  args: { name: "Ada Okafor", size: "md", tone: "ink" },
  argTypes: {
    size: { control: "select", options: ["xs", "sm", "md", "lg"] },
    tone: {
      control: "select",
      options: ["ink", "coral", "info", "success", "warning"],
    },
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

export const PortraitsAndInitials: Story = {
  name: "Real portraits and initials fallback",
  render: () => (
    <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-5">
      <div className="flex items-center gap-3">
        <Avatar
          name="Amina Yusuf"
          src="https://i.pravatar.cc/120?img=47"
          size="lg"
        />
        <div>
          <p className="text-sm font-semibold">Amina Yusuf</p>
          <p className="text-xs text-[var(--vms-ink-muted)]">
            Resident · photo available
          </p>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <Avatar
          name="Kelvin James"
          src="https://i.pravatar.cc/120?img=12"
          size="lg"
          tone="coral"
        />
        <div>
          <p className="text-sm font-semibold">Kelvin James</p>
          <p className="text-xs text-[var(--vms-ink-muted)]">
            Visitor · photo available
          </p>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <Avatar name="Zara Bello" size="lg" tone="info" />
        <div>
          <p className="text-sm font-semibold">Zara Bello</p>
          <p className="text-xs text-[var(--vms-ink-muted)]">
            No photo · initials fallback
          </p>
        </div>
      </div>
    </div>
  ),
  parameters: {
    docs: {
      description: {
        story:
          "Portrait URLs use public sample photography for documentation only. Production profile images must follow the person’s photo-consent and media-access rules.",
      },
    },
  },
};
