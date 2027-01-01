import { describe, expect, it } from "vitest";

import { DOMAIN_PLAYBOOKS } from "./domainPlaybooks";
import { PAGE_GUIDES } from "./pageGuides";

describe("domain playbooks", () => {
  it("defines a setup path for all four operating types", () => {
    expect(Object.keys(DOMAIN_PLAYBOOKS).sort()).toEqual([
      "commercial",
      "hospitality",
      "mixed_use",
      "residential",
    ]);
    for (const playbook of Object.values(DOMAIN_PLAYBOOKS)) {
      expect(playbook.summary.trim()).not.toBe("");
      expect(playbook.setup.map((step) => step.milestone)).toEqual([
        "place",
        "person",
        "access",
        "billing",
        "maintenance",
      ]);
      for (const step of playbook.setup) {
        expect(step.label.trim()).not.toBe("");
        expect(step.description.trim()).not.toBe("");
        expect(step.module.trim()).not.toBe("");
      }
    }
  });

  it("only overrides page guides that exist and uses valid step keys", () => {
    const guides = new Map(PAGE_GUIDES.map((guide) => [guide.id, guide]));
    for (const playbook of Object.values(DOMAIN_PLAYBOOKS)) {
      for (const [guideId, override] of Object.entries(playbook.pageGuides)) {
        const guide = guides.get(guideId);
        expect(guide, guideId).toBeDefined();
        const keys = new Set(guide!.steps.map((step) => step.key));
        for (const stepKey of Object.keys(override.steps ?? {})) {
          expect(keys.has(stepKey), `${guideId}:${stepKey}`).toBe(true);
        }
      }
    }
  });

  it("includes the hospitality daily operations named by the playbook", () => {
    expect(
      DOMAIN_PLAYBOOKS.hospitality.operations.map((operation) => operation.key),
    ).toEqual(["housekeeping", "service_requests"]);
  });
});
