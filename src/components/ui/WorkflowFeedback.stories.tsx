import { playStorySmoke } from "@/components/ui/storybook-play";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Button } from "./Button";
import { RequestErrorState } from "./RequestErrorState";
import { WorkflowTimeline } from "./WorkflowTimeline";

const meta = {
  play: playStorySmoke,
  title: "Atoms/Feedback/Workflow states",
  component: WorkflowTimeline,
  args: { steps: [] },
  tags: ["autodocs"],
} satisfies Meta<typeof WorkflowTimeline>;

export default meta;
type Story = StoryObj<typeof meta>;

export const WorkflowProgress: Story = {
  render: () => (
    <div className="w-full max-w-xl">
      <WorkflowTimeline
        label="Site setup progress"
        steps={[
          {
            id: "organization",
            label: "Organization profile",
            description: "Identity and operating context are saved.",
            state: "complete",
          },
          {
            id: "site",
            label: "First Site",
            description: "Add the Site where operations will run.",
            state: "current",
          },
          {
            id: "places",
            label: "Places and spaces",
            description: "Create units, rooms, or commercial spaces.",
            state: "pending",
          },
          {
            id: "invite",
            label: "Invite the team",
            description: "Give Site operators their own access.",
            state: "pending",
          },
        ]}
      />
    </div>
  ),
};

export const WorkflowWithAnIssue: Story = {
  render: () => (
    <div className="w-full max-w-xl">
      <WorkflowTimeline
        label="Document upload progress"
        steps={[
          { id: "select", label: "Select document", state: "complete" },
          {
            id: "upload",
            label: "Upload",
            description: "The file could not be stored.",
            state: "error",
          },
          { id: "assign", label: "Assign to a Place", state: "pending" },
        ]}
      />
    </div>
  ),
};

export const InlineRequestError: Story = {
  render: () => (
    <div className="w-full max-w-3xl">
      <RequestErrorState
        title="Could not refresh the places register"
        description="The saved results are still available. Try again when your connection is stable."
        onRetry={() => undefined}
        secondaryAction={
          <Button variant="ghost" size="sm">
            View saved results
          </Button>
        }
      />
    </div>
  ),
};

export const BlockingRequestError: Story = {
  render: () => (
    <div className="w-full max-w-3xl rounded-xl border border-[var(--vms-line)] bg-[var(--vms-canvas)]">
      <RequestErrorState
        variant="blocking"
        tone="warning"
        title="This workspace is temporarily unavailable"
        description="We could not confirm your current Site access. Retry to check your active permissions."
        retryLabel="Check access again"
        onRetry={() => undefined}
      />
    </div>
  ),
};
