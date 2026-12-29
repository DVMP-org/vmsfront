import { playStorySmoke } from "@/components/ui/storybook-play";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";

const meta = {
  play: playStorySmoke,
  title: "Foundations/Semantic tokens",
  parameters: { layout: "padded" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const swatches = [
  ["Canvas", "--vms-canvas"],
  ["Surface", "--vms-surface"],
  ["Surface subtle", "--vms-surface-subtle"],
  ["Ink", "--vms-ink"],
  ["Muted ink", "--vms-ink-muted"],
  ["Action", "--vms-action"],
  ["Active accent", "--vms-active-accent"],
  ["Success", "--vms-success"],
  ["Warning", "--vms-warning"],
  ["Danger", "--vms-danger"],
  ["Information", "--vms-info"],
];

export const ColorAndType: Story = {
  render: () => (
    <div className="w-full max-w-4xl space-y-8">
      <section aria-labelledby="semantic-colors-heading">
        <h2
          id="semantic-colors-heading"
          className="mb-3 text-base font-semibold"
        >
          Semantic colors
        </h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {swatches.map(([label, token]) => (
            <li
              key={token}
              className="overflow-hidden rounded-lg border border-[var(--vms-line)] bg-white"
            >
              <div
                className="h-12 border-b border-[var(--vms-line)]"
                style={{ background: `var(${token})` }}
              />
              <div className="p-3">
                <p className="text-sm font-semibold">{label}</p>
                <code className="text-xs text-[var(--vms-ink-muted)]">
                  {token}
                </code>
              </div>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="type-heading">
        <h2 id="type-heading" className="mb-3 text-base font-semibold">
          Interface typography
        </h2>
        <div className="space-y-3 rounded-lg border border-[var(--vms-line)] bg-white p-5">
          <p className="text-2xl font-semibold">
            Property operations, in context
          </p>
          <p className="text-base">
            Keep labels clear and instructions close to each control.
          </p>
          <p className="text-sm text-[var(--vms-ink-muted)]">
            Site · Lakeside Court · 48 Places
          </p>
          <p className="text-sm font-medium tabular-nums">NGN 245,000.00</p>
        </div>
      </section>
    </div>
  ),
};
