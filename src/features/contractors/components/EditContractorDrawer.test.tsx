import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  reset: vi.fn(),
  update: vi.fn(),
  resend: vi.fn(),
}));

vi.mock("../queries", () => ({
  useUpdateContractor: () => ({
    mutate: mocks.update,
    isPending: false,
    reset: mocks.reset,
  }),
  useResendContractorDocumentLink: () => ({
    mutate: mocks.resend,
    isPending: false,
  }),
}));

vi.mock("@/features/files/components/AttachmentManager", () => ({
  AttachmentManager: () => <div>Contractor photos</div>,
}));

vi.mock("@/features/documents/DocumentAssignmentPicker", () => ({
  DocumentAssignmentPicker: () => <div>Assigned documents</div>,
}));

import { EditContractorDrawer } from "./EditContractorDrawer";
import type { Contractor } from "../api";

const contractor: Contractor = {
  id: "contractor-1",
  organization_id: "org-1",
  site_id: "site-1",
  contact_name: "Sam Contractor",
  company_name: "Example Services",
  email: "sam@example.test",
  phone: null,
  purpose: "Electrical repairs",
  status: "active",
  requires_permit: false,
  permit_reference: null,
  permit_expires_at: null,
  access_from: "2026-12-11T12:00:00Z",
  access_to: "2026-12-12T12:00:00Z",
  notes: "Bring a ladder",
  invited_at: null,
  revoked_at: null,
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
};

describe("EditContractorDrawer", () => {
  beforeEach(() => {
    mocks.reset.mockClear();
    mocks.update.mockClear();
    mocks.resend.mockClear();
  });

  it("keeps the open form steady when the Site timezone resolves or changes", () => {
    const view = render(
      <EditContractorDrawer
        contractor={contractor}
        siteId="site-1"
        siteTimezone={null}
        canAssignDocuments
        canCreateDocuments
        canResendDocumentLink
        onClose={vi.fn()}
      />,
    );

    const purpose = screen.getByLabelText("Purpose");
    fireEvent.change(purpose, { target: { value: "Updated purpose" } });

    view.rerender(
      <EditContractorDrawer
        contractor={contractor}
        siteId="site-1"
        siteTimezone="Africa/Lagos"
        canAssignDocuments
        canCreateDocuments
        canResendDocumentLink
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByLabelText("Purpose")).toHaveValue("Updated purpose");
    const accessFrom = document.getElementById(
      "contractor-edit-from",
    ) as HTMLInputElement;
    expect(accessFrom).toHaveValue("2026-12-11T13:00");

    fireEvent.change(accessFrom, { target: { value: "2026-12-11T15:00" } });
    view.rerender(
      <EditContractorDrawer
        contractor={contractor}
        siteId="site-1"
        siteTimezone="Europe/London"
        canAssignDocuments
        canCreateDocuments
        canResendDocumentLink
        onClose={vi.fn()}
      />,
    );
    expect(accessFrom).toHaveValue("2026-12-11T15:00");
    expect(mocks.reset).not.toHaveBeenCalled();
  });
});
