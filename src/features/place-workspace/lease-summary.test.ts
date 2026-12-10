import { describe, expect, it } from "vitest";

import type { LeaseAgreement } from "./api";
import { leaseStep } from "./lease-summary";

function lease(overrides: Partial<LeaseAgreement> = {}): LeaseAgreement {
  return {
    id: "lease-1",
    reference: "LSE-2026-014",
    kind: "lease",
    status: "pending_signature",
    starts_at: "2026-01-01T00:00:00Z",
    ends_at: "2027-01-01T00:00:00Z",
    rent_amount: "500000.00",
    currency: "NGN",
    rent_cadence: "monthly",
    deposit_amount: null,
    notice_days: 30,
    signed_at: null,
    accepted_at: null,
    cadence_selection: "party_selectable",
    charge_lines: [
      {
        id: "line-1",
        name: "Rent",
        amount: "500000.00",
        currency: "NGN",
        recurrence: "monthly",
        status: "applied",
      },
    ],
    documents: [],
    ...overrides,
  };
}

describe("leaseStep", () => {
  it("asks for cadence before acceptance when the tenant may choose", () => {
    expect(leaseStep(lease())).toMatchObject({
      key: "cadence",
      stage: 2,
      cta: "Choose cadence",
    });
  });

  it("asks for documents first when one requires acknowledgement", () => {
    expect(
      leaseStep(
        lease({
          documents: [
            {
              id: "document-1",
              title: "House rules",
              category: "policy",
              original_name: "rules.pdf",
              mime_type: "application/pdf",
              size_bytes: 100,
              url: "/files/rules.pdf",
              created_at: "2026-01-01T00:00:00Z",
              requires_acknowledgement: true,
              is_directly_assigned: true,
              acknowledged_at: null,
            },
          ],
        }),
      ),
    ).toMatchObject({ key: "documents", stage: 1 });
  });

  it("asks the accepted tenant to activate once documents are done", () => {
    expect(
      leaseStep(lease({ accepted_at: "2026-01-05T09:00:00Z" })),
    ).toMatchObject({
      key: "activate",
      stage: 3,
      cta: "Activate lease",
    });
  });

  it("becomes the lease record once active", () => {
    expect(leaseStep(lease({ status: "active" }))).toMatchObject({
      key: "active",
      stage: 4,
      cta: "View lease details",
    });
  });
});
