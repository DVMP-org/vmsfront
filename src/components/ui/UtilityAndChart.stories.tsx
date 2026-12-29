import { playStorySmoke } from "@/components/ui/storybook-play";
import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Info, Mail } from "lucide-react";

import { Button } from "./Button";
import { FinancialAreaChart } from "./FinancialAreaChart";
import { FinancialBarChart } from "./FinancialBarChart";
import PageLoader from "./PageLoader";
import { ScrollArea } from "./ScrollArea";
import { Switch } from "./Switch";
import { Tooltip } from "./Tooltip";
import { ErrorMessage } from "./form/ErrorMessage";
import { FormDescription } from "./form/FormDescription";
import { FormLabel } from "./label/FormLabel";

const meta = {
  play: playStorySmoke,
  title: "Atoms/Utilities and data/Shared utilities",
  component: Switch,
  args: { checked: false, onChange: () => undefined, label: "Example toggle" },
  tags: ["autodocs"],
} satisfies Meta<typeof Switch>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Toggle: Story = {
  render: () => <ToggleExample />,
};

function ToggleExample() {
  const [enabled, setEnabled] = useState(true);

  return (
    <div className="w-full max-w-lg rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-5">
      <Switch
        id="visitor-notifications"
        label="Visitor notifications"
        description="Send an update when a visitor checks in."
        checked={enabled}
        onChange={setEnabled}
      />
      <p className="mt-3 text-sm text-[var(--vms-ink-muted)]">
        {enabled ? "Notifications are on." : "Notifications are off."}
      </p>
    </div>
  );
}

export const TooltipAndFormText: Story = {
  render: () => (
    <div className="w-full max-w-md space-y-4 rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-5">
      <div className="flex items-center gap-2">
        <FormLabel htmlFor="billing-email" showAsterisk>
          Billing email
        </FormLabel>
        <Tooltip content="This address receives site statements and payment notices.">
          <button
            type="button"
            aria-label="About billing email"
            className="rounded-full p-1 text-[var(--vms-ink-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
          >
            <Info className="h-4 w-4" aria-hidden="true" />
          </button>
        </Tooltip>
      </div>
      <input
        id="billing-email"
        className="min-h-11 w-full rounded-[var(--vms-radius-control)] border border-[var(--vms-line-strong)] bg-[var(--vms-surface)] px-3 text-sm"
        placeholder="finance@example.com"
      />
      <FormDescription>
        Use a shared address monitored by the finance team.
      </FormDescription>
      <ErrorMessage error="Enter a valid email address." />
      <div className="pt-2">
        <Button>
          <Mail className="mr-2 h-4 w-4" />
          Send invitation
        </Button>
      </div>
    </div>
  ),
};

export const ScrollableContent: Story = {
  render: () => (
    <ScrollArea className="h-64 w-full max-w-md rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4">
      <div className="space-y-3 pr-4">
        {Array.from({ length: 12 }, (_, index) => (
          <article
            key={index}
            className="rounded-lg border border-[var(--vms-line)] p-3"
          >
            <h3 className="text-sm font-semibold">Site update {index + 1}</h3>
            <p className="mt-1 text-xs leading-5 text-[var(--vms-ink-muted)]">
              Routine property operations information remains readable inside
              the bounded scroll region.
            </p>
          </article>
        ))}
      </div>
    </ScrollArea>
  ),
};

export const PageLoading: Story = {
  render: () => (
    <div className="w-full max-w-xl rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)]">
      <PageLoader message="Loading site records…" />
    </div>
  ),
};

export const FinancialArea: Story = {
  render: () => (
    <div className="w-full max-w-3xl">
      <FinancialAreaChart
        title="Monthly collections"
        description="Settled charges compared with the amount billed."
        primaryLabel="Collected"
        secondaryLabel="Billed"
        points={[
          { label: "Jul", currency: "NGN", primary: 182000, secondary: 220000 },
          { label: "Aug", currency: "NGN", primary: 236000, secondary: 260000 },
          { label: "Sep", currency: "NGN", primary: 218000, secondary: 255000 },
          { label: "Oct", currency: "NGN", primary: 301000, secondary: 318000 },
          { label: "Nov", currency: "NGN", primary: 284000, secondary: 330000 },
          { label: "Dec", currency: "NGN", primary: 356000, secondary: 380000 },
        ]}
      />
    </div>
  ),
};

export const FinancialBars: Story = {
  render: () => (
    <div className="w-full max-w-3xl">
      <FinancialBarChart
        title="Collections by Site"
        description="Fictional monthly charge totals with chart labels and exact values."
        primaryLabel="Collected"
        secondaryLabel="Outstanding"
        points={[
          {
            label: "Lakeside",
            currency: "NGN",
            primary: 780000,
            secondary: 125000,
          },
          {
            label: "Northstar",
            currency: "NGN",
            primary: 642000,
            secondary: 84000,
          },
          {
            label: "Harbour",
            currency: "NGN",
            primary: 525000,
            secondary: 171000,
          },
        ]}
      />
    </div>
  ),
};
