import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { playStorySmoke } from "@/components/ui/storybook-play";
import type { AccessPresence } from "@/features/checkpoints/api";

import { PassagesPresence } from "./PassagesPresence";

const items = [
  {
    subject_type: "site_employee",
    site_employee_id: "employee-e2e",
    person_name: "Gate Guard",
    place_id: "place-e2e",
    place_name: "Harbour Court · Flat 4B",
    gate_id: "main-gate",
    gate_name: "Main Gate",
    state: "checked_in",
    since: "2026-12-20T08:00:00Z",
  },
  {
    subject_type: "visitor",
    party_id: "party-visitor",
    person_name: "Maya Okafor",
    place_id: "place-e2e",
    place_name: "Harbour Court · Flat 4B",
    gate_id: "lobby",
    gate_name: "Main lobby",
    state: "checked_in",
    since: "2026-12-20T09:15:00Z",
  },
  {
    subject_type: "party",
    party_id: "party-resident",
    person_name: "Ada Okafor",
    place_id: "place-e2e",
    place_name: "Harbour Court · Flat 4B",
    gate_id: null,
    gate_name: null,
    state: "checked_in",
    since: "2026-12-20T10:30:00Z",
  },
] satisfies AccessPresence[];

const meta = {
  play: playStorySmoke,
  title: "Features/Access/Passages presence",
  component: PassagesPresence,
  tags: ["autodocs"],
  parameters: { layout: "padded" },
} satisfies Meta<typeof PassagesPresence>;

export default meta;
type Story = StoryObj<typeof meta>;

export const OnSite: Story = {
  name: "Employees, visitors and Parties currently on site",
  args: { items, total: items.length },
};

export const EmployeeOnly: Story = {
  name: "A Site employee on site",
  args: { items: [items[0]], total: 1 },
};
