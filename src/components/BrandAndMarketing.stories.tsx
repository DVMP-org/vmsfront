import { playStorySmoke } from "@/components/ui/storybook-play";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { EnfoldMark, EnfoldWordmark } from "./brand/EnfoldBrand";
import { LogoFull } from "./LogoFull";
import { OperationsIllustration } from "./illustrations/OperationsIllustration";
import { HierarchyDiagram } from "./marketing/HierarchyDiagram";
import { MarketingPageIllustration } from "./marketing/MarketingPageIllustration";
import { MarketingPropertyImage } from "./marketing/MarketingPropertyImage";
import { SiteOperationsStory } from "./marketing/SiteOperationsStory";
import { SetupProgress } from "./onboarding/SetupProgress";

const meta = {
  play: playStorySmoke,
  title: "Patterns/Brand, illustrations, and marketing layouts",
  parameters: { layout: "fullscreen" },
  tags: ["autodocs"],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const BrandLockups: Story = {
  name: "Brand · marks and wordmarks",
  render: () => (
    <section className="w-full max-w-4xl space-y-6 rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-6">
      <h2 className="text-sm font-semibold">Shared brand lockups</h2>
      <div className="flex flex-wrap items-center gap-8">
        <EnfoldWordmark size="sm" alt="Enfold" />
        <EnfoldWordmark size="md" alt="Enfold" />
        <EnfoldWordmark size="lg" alt="Enfold" />
        <EnfoldMark size={40} />
        <LogoFull width={168} height={48} />
      </div>
    </section>
  ),
};

export const ProductIllustrations: Story = {
  name: "Code-native illustrations · operations states",
  render: () => (
    <section className="grid w-full max-w-5xl gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {(
        [
          ["property", "Property and Places"],
          ["people", "People and relationships"],
          ["access", "Access and checkpoints"],
          ["finance", "Finance and collections"],
          ["search", "No matching records"],
          ["generic", "Operations workspace"],
        ] as const
      ).map(([variant, label]) => (
        <article
          key={variant}
          className="flex min-h-36 items-center gap-4 rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4"
        >
          <OperationsIllustration variant={variant} className="w-28 shrink-0" />
          <h3 className="text-sm font-medium">{label}</h3>
        </article>
      ))}
    </section>
  ),
};

export const OrganizationPortfolioStructure: Story = {
  name: "Organization to Site to Place hierarchy",
  render: () => (
    <div className="w-full max-w-4xl rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-5">
      <HierarchyDiagram />
    </div>
  ),
};

export const MarketingCapabilityIllustration: Story = {
  name: "Marketing · interactive capability illustration",
  render: () => (
    <div className="w-full max-w-4xl rounded-2xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-5">
      <MarketingPageIllustration
        variant="visitor-management"
        title="Visitor management with site context"
        interactive
      />
    </div>
  ),
};

export const PropertyPhotography: Story = {
  name: "Marketing · property images by operating context",
  render: () => (
    <section className="grid w-full max-w-5xl gap-4 sm:grid-cols-2">
      {(["residential", "commercial", "hospitality", "mixed-use"] as const).map(
        (kind) => (
          <article
            key={kind}
            className="overflow-hidden rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)]"
          >
            <MarketingPropertyImage kind={kind} className="h-52" />
            <p className="p-3 text-sm font-medium capitalize">
              {kind.replace("-", " ")}
            </p>
          </article>
        ),
      )}
    </section>
  ),
};

export const ConnectedSiteOperations: Story = {
  name: "Marketing · site activity story",
  render: () => (
    <div className="w-full max-w-5xl overflow-hidden rounded-2xl">
      <SiteOperationsStory />
    </div>
  ),
};

export const OrganizationSetupProgress: Story = {
  name: "Organization setup · sequential progress",
  render: () => (
    <div className="w-full max-w-4xl space-y-5">
      <SetupProgress currentStep="site" />
      <SetupProgress currentStep="plan" />
    </div>
  ),
  parameters: {
    docs: {
      description: {
        story:
          "The progress rail reports server-owned setup completion; it does not let users skip ahead by clicking a future step.",
      },
    },
  },
};
