import { playStorySmoke } from "@/components/ui/storybook-play";
import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Building2 } from "lucide-react";

import { Button } from "./Button";
import { Input } from "./Input";
import { Modal } from "./Modal";
import { SlideOver } from "./SlideOver";

const meta = {
  play: playStorySmoke,
  title: "Atoms/Overlays/Modal and slide over",
  component: Modal,
  args: { isOpen: false, onClose: () => undefined, children: null },
  parameters: { layout: "fullscreen" },
  tags: ["autodocs"],
} satisfies Meta<typeof Modal>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ModalDialog: Story = {
  render: () => <ModalExample />,
};

function ModalExample() {
  const [open, setOpen] = useState(true);

  return (
    <main className="min-h-[70vh] p-6">
      <Button onClick={() => setOpen(true)}>Open site settings</Button>
      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        title="Site settings"
        description="Update the details operators use to identify this Site."
        icon={Building2}
        size="md"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => setOpen(false)}>Save changes</Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Input label="Site name" defaultValue="Lakeside Court" />
          <Input
            label="Support email"
            type="email"
            defaultValue="ops@example.test"
          />
        </div>
      </Modal>
    </main>
  );
}

export const SlideOverPanel: Story = {
  render: () => <SlideOverExample />,
};

function SlideOverExample() {
  const [open, setOpen] = useState(true);

  return (
    <main className="min-h-[70vh] p-6">
      <Button onClick={() => setOpen(true)}>Open place details</Button>
      <SlideOver
        isOpen={open}
        onClose={() => setOpen(false)}
        title="Apartment 4B"
        eyebrow="Lakeside Court"
        description="A quick record view that keeps the register in context."
        size="md"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Close
            </Button>
            <Button onClick={() => setOpen(false)}>Save changes</Button>
          </div>
        }
      >
        <dl className="grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-xs text-[var(--vms-ink-muted)]">Place type</dt>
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
            <dd className="mt-1 text-sm font-medium">Today</dd>
          </div>
        </dl>
      </SlideOver>
    </main>
  );
}
