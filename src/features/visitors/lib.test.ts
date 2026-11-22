import { describe, expect, it } from "vitest";

import {
  toVisitorRow,
  visitorStatusLabel,
  visitorStatusVariant,
} from "./lib";

const visitor = {
  guest_id: "guest-1",
  invitation_id: "invite",
  code: "INV-985327",
  suffix: "001",
  guest_name: "Ada Visitor",
  email: "ada@visitor.test",
  phone: null,
  host_name: "Alex Morgan",
  destination_name: "Apartment A-101",
  valid_to: "2026-11-07T16:00:00.000Z",
  guest_state: "checked_in",
  status: "checked_in",
};

describe("visitor register rows", () => {
  it("projects a server visitor row and its invitation code", () => {
    const row = toVisitorRow(visitor);

    expect(row.guestName).toBe("Ada Visitor");
    expect(row.visitorId).toBe("INV-985327-001");
    expect(row.status).toBe("checked_in");
  });

  it("turns machine states into the words the office uses", () => {
    expect(visitorStatusLabel({ status: "requested" })).toBe(
      "Awaiting approval",
    );
    expect(visitorStatusLabel({ status: "approved" })).toBe("Expected");
    expect(visitorStatusVariant("expired")).toBe("danger");
    expect(visitorStatusVariant("checked_in")).toBe("info");
  });
});
