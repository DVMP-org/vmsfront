import { playStorySmoke } from "@/components/ui/storybook-play";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { DetailPage } from "./DetailPage";
import { features, platform, solutions } from "./content";
import {
  featureDetails,
  platformDetails,
  solutionDetails,
} from "./page-details";

const meta = {
  play: playStorySmoke,
  title: "Layouts/Marketing detail pages",
  parameters: { layout: "fullscreen" },
  tags: ["autodocs"],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const ResidentialSolution: Story = {
  name: "Solution page · residential",
  render: () => (
    <DetailPage
      kind="solution"
      data={{ ...solutions.residential, ...solutionDetails.residential }}
    />
  ),
};

export const HospitalitySolution: Story = {
  name: "Solution page · hospitality",
  render: () => (
    <DetailPage
      kind="solution"
      data={{ ...solutions.hospitality, ...solutionDetails.hospitality }}
    />
  ),
};

export const VisitorManagementFeature: Story = {
  name: "Feature page · visitor management",
  render: () => (
    <DetailPage
      kind="feature"
      data={{
        ...features["visitor-management"],
        ...featureDetails["visitor-management"],
      }}
    />
  ),
};

export const ConnectedInfrastructurePlatform: Story = {
  name: "Platform page · connected infrastructure",
  render: () => (
    <DetailPage
      kind="platform"
      data={{
        ...platform["connected-infrastructure"],
        ...platformDetails["connected-infrastructure"],
      }}
    />
  ),
};
