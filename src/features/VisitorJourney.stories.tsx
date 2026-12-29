import { playStorySmoke } from "@/components/ui/storybook-play";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { VisitorJourneyPanel } from "@/features/access-journey/VisitorJourneyPanel";
import type { CheckpointEvent } from "@/features/access-journey/api";

const meta = {
  play: playStorySmoke,
  title: "Features/Access/Visitor journey",
  component: VisitorJourneyPanel,
  tags: ["autodocs"],
  parameters: { layout: "padded" },
} satisfies Meta<typeof VisitorJourneyPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

const guests = [
  {
    id: "guest-amina",
    display_name_snapshot: "Amina Yusuf",
    suffix: "4821",
    state: "checked_in",
  },
  {
    id: "guest-kelvin",
    display_name_snapshot: "Kelvin James",
    suffix: "7054",
    state: "expected",
  },
];

const gates = [
  { id: "gate-east", name: "East entrance" },
  { id: "gate-lobby", name: "Main lobby", dependency_id: "gate-east" },
  {
    id: "gate-residence",
    name: "Residential wing",
    dependency_id: "gate-lobby",
  },
];

const events: CheckpointEvent[] = [
  {
    id: "event-1",
    organization_id: "org-demo",
    visit_authorization_id: "auth-demo",
    visit_session_id: "session-demo",
    visit_guest_id: "guest-amina",
    checkpoint_presence_id: "presence-demo",
    place_id: "place-4b",
    person_name: "Amina Yusuf",
    place_name: "Apartment 4B",
    gate_name: "East entrance",
    gate_id: "gate-east",
    lane_id: null,
    direction: "entry",
    outcome: "allowed",
    reason_code: "valid_credential",
    idempotency_key: "demo-allowed-entry",
    scanned_by_admin_id: "admin-demo",
    occurred_at: "2026-12-13T09:12:00+01:00",
    created_at: "2026-12-13T09:12:00+01:00",
  },
  {
    id: "event-2",
    organization_id: "org-demo",
    visit_authorization_id: "auth-demo",
    visit_session_id: "session-demo",
    visit_guest_id: "guest-amina",
    checkpoint_presence_id: "presence-demo",
    place_id: "place-4b",
    person_name: "Amina Yusuf",
    place_name: "Apartment 4B",
    gate_name: "Main lobby",
    gate_id: "gate-lobby",
    lane_id: null,
    direction: "entry",
    outcome: "allowed",
    reason_code: "valid_credential",
    idempotency_key: "demo-allowed-lobby",
    scanned_by_admin_id: "admin-demo",
    occurred_at: "2026-12-13T09:18:00+01:00",
    created_at: "2026-12-13T09:18:00+01:00",
  },
];

export const RouteAndScanHistory: Story = {
  name: "Route progress and recorded scans",
  args: { guests, gates, events, timeZone: "Africa/Lagos" },
  parameters: {
    docs: {
      description: {
        story:
          "Demonstrates the ordered access route, current checkpoint, completed entry scans, visitor selection, and timestamps using fictional data. The panel receives already-authorized events; it does not perform access decisions.",
      },
    },
  },
};

export const ScanHistoryWithoutRoute: Story = {
  name: "Recorded scans without a route map",
  args: { guests, events, showRoute: false, timeZone: "Africa/Lagos" },
};

export const Loading: Story = {
  name: "Loading",
  args: { guests: [], events: [], loading: true },
};

export const RecoverableError: Story = {
  name: "Recoverable error",
  args: {
    guests: [],
    events: [],
    error: "Visitor scan history could not be loaded.",
    onRetry: () => undefined,
  },
};
