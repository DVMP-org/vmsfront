import { playStorySmoke } from "@/components/ui/storybook-play";
import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Building2, ShieldAlert } from "lucide-react";

import { Button } from "./Button";
import { Drawer } from "./Drawer";
import { Field } from "./form/Field";
import { FormDrawer } from "./form/FormDrawer";
import { Input } from "./Input";
import { MarkdownEditor } from "./MarkdownEditor";
import { Modal } from "./Modal";
import { OverlayHeader } from "./OverlayHeader";
import { QRScanner } from "./QRScanner";
import { RichTextEditor } from "./RichTextEditor";
import { useConfirmAction } from "./useConfirmAction";

const meta = {
  play: playStorySmoke,
  title: "Patterns/Overlays and editors",
  parameters: { layout: "fullscreen" },
  tags: ["autodocs"],
} satisfies Meta<typeof FormDrawer>;

export default meta;
type Story = StoryObj<typeof meta>;

export const FormDrawerCreate: Story = {
  name: "Form drawer · create a service request",
  render: () => (
    <FormDrawer
      isOpen
      onClose={() => undefined}
      onSubmit={(event) => event.preventDefault()}
      title="Create maintenance request"
      description="Record the issue and its Place so the Site team can assign the work."
      submitLabel="Create request"
      footerNote="A request is visible to authorized Site operators."
      error={null}
    >
      <div className="space-y-5">
        <Field
          id="request-title"
          label="Request title"
          required
          description="Use a short, specific description."
        >
          {(control) => (
            <Input
              {...control}
              placeholder="e.g. Water leak under the kitchen sink"
            />
          )}
        </Field>
        <Field id="request-place" label="Place">
          {(control) => (
            <select
              {...control}
              className="h-11 w-full rounded-md border border-[var(--vms-line-strong)] bg-[var(--vms-surface)] px-3 text-sm"
            >
              <option>Apartment 4B · Lakeside Court</option>
              <option>Suite 12 · Northstar Plaza</option>
            </select>
          )}
        </Field>
        <Field
          id="request-notes"
          label="Details"
          description="Add enough context for the team to prepare."
        >
          {(control) => (
            <textarea
              {...control}
              className="min-h-28 w-full rounded-md border border-[var(--vms-line-strong)] bg-[var(--vms-surface)] p-3 text-sm"
              defaultValue="Water is pooling below the sink. The shutoff valve is closed."
            />
          )}
        </Field>
      </div>
    </FormDrawer>
  ),
};

export const DrawerRecordDetail: Story = {
  name: "Drawer · record detail beside a register",
  render: () => (
    <div className="min-h-[76vh] p-6">
      <Drawer
        isOpen
        onClose={() => undefined}
        title="Apartment 4B"
        eyebrow="Lakeside Court"
        description="A quick record view that keeps the register in context."
        icon={Building2}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary">Close</Button>
            <Button>Edit place</Button>
          </div>
        }
      >
        <dl className="grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-xs text-[var(--vms-ink-muted)]">Type</dt>
            <dd className="mt-1 text-sm font-medium">Residential unit</dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--vms-ink-muted)]">Occupancy</dt>
            <dd className="mt-1 text-sm font-medium">Occupied</dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--vms-ink-muted)]">Residents</dt>
            <dd className="mt-1 text-sm font-medium">2 active relationships</dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--vms-ink-muted)]">
              Last updated
            </dt>
            <dd className="mt-1 text-sm font-medium">Today, 09:42</dd>
          </div>
        </dl>
      </Drawer>
    </div>
  ),
};

export const AlertConfirmation: Story = {
  name: "Confirmation modal · review before an action",
  render: () => <ConfirmationExample />,
};

export const ConfirmActionHook: Story = {
  name: "Confirmation hook · asynchronous action and recovery",
  render: () => <ConfirmActionExample />,
  parameters: {
    docs: {
      description: {
        story:
          "The shared hook stages a destructive action for explicit confirmation, keeps the panel busy while it runs, and displays a recoverable API error if the action rejects.",
      },
    },
  },
};

function ConfirmationExample() {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-[60vh] p-6">
      <Button variant="destructive" onClick={() => setOpen(true)}>
        <ShieldAlert className="mr-2 h-4 w-4" />
        Suspend visitor credential
      </Button>
      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        title="Suspend this credential?"
        description="A suspended credential cannot be used for new check-ins. Past movement records remain available."
        icon={ShieldAlert}
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={() => setOpen(false)}>
              Suspend credential
            </Button>
          </div>
        }
      >
        <p className="text-sm text-[var(--vms-ink-muted)]">
          Visitor pass · valid through 18 December
        </p>
      </Modal>
    </div>
  );
}

function ConfirmActionExample() {
  const { confirmAction, confirmationDialog } = useConfirmAction();
  return (
    <div className="min-h-[60vh] p-6">
      <Button
        variant="destructive"
        onClick={() =>
          confirmAction({
            title: "Archive this Site?",
            description:
              "Operators will no longer see this Site in the active portfolio. Historical records remain available.",
            confirmLabel: "Archive Site",
            onConfirm: async () => undefined,
          })
        }
      >
        Stage archive
      </Button>
      {confirmationDialog}
    </div>
  );
}

export const RichTextContent: Story = {
  name: "Rich text editor · announcements",
  render: () => (
    <div className="w-full max-w-4xl space-y-2">
      <h2 className="text-sm font-semibold">Resident announcement</h2>
      <RichTextEditor
        value="<p><strong>Water supply update</strong></p><p>Maintenance is scheduled for <em>Tuesday at 10:00</em>. Please keep the service corridor clear.</p>"
        onChange={() => undefined}
        placeholder="Write an announcement..."
        minHeight={180}
      />
    </div>
  ),
};

export const MarkdownContent: Story = {
  name: "Markdown editor · operational notes",
  render: () => (
    <div className="w-full max-w-4xl space-y-2">
      <h2 className="text-sm font-semibold">Site handover note</h2>
      <MarkdownEditor
        value={
          "## Evening handover\n\n- Check the visitor queue at Gate A\n- Follow up **work order 184**\n- The water contractor arrives at 14:00"
        }
        onChange={() => undefined}
        placeholder="Write operational notes..."
        height={240}
      />
    </div>
  ),
};

export const OverlayHeading: Story = {
  name: "Overlay header · title and contextual close",
  render: () => (
    <div className="w-full max-w-xl overflow-hidden rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)]">
      <OverlayHeader
        title="Review charge"
        titleId="story-charge-title"
        description="Confirm the amount and responsible Place before continuing."
        descriptionId="story-charge-description"
        icon={Building2}
        eyebrow="Lakeside Court · Apartment 4B"
        onClose={() => undefined}
        closeLabel="Close charge review"
      />
      <div className="p-6 text-sm text-[var(--vms-ink-muted)]">
        Overlay content is placed below the shared heading.
      </div>
    </div>
  ),
};

export const QRScannerCameraConsent: Story = {
  name: "QR scanner · camera starts only after selection",
  render: () => <ScannerLauncher />,
  parameters: {
    docs: {
      description: {
        story:
          "The scanner requests camera access only when you choose Start camera. Opening this story does not activate the device camera.",
      },
    },
  },
};

function ScannerLauncher() {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div className="min-h-[50vh] p-6">
      <p className="mb-3 max-w-lg text-sm text-[var(--vms-ink-muted)]">
        Use a visitor credential QR code to add a check-in record for the
        current Site.
      </p>
      <Button onClick={() => setIsOpen(true)}>Start camera</Button>
      {isOpen ? (
        <QRScanner
          onScan={() => setIsOpen(false)}
          onClose={() => setIsOpen(false)}
        />
      ) : null}
    </div>
  );
}
