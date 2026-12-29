import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { OrganizationKnowledgePage } from "./OrganizationKnowledgePage";

const mocks = vi.hoisted(() => ({
  upload: vi.fn(),
  retry: vi.fn(),
  refetch: vi.fn(),
  docs: [] as unknown[],
}));

vi.mock("@/hooks/use-admin-profile", () => ({
  useAdminProfile: () => ({
    data: { effective_permissions: ["organizations.update"] },
    isLoading: false,
  }),
}));
vi.mock("@/lib/permissions", () => ({
  hasAdminPermission: (_profile: unknown, permission: string) =>
    permission === "organizations.update",
}));
vi.mock("@/features/ai-assistant/AssistantUsageCard", () => ({
  AssistantUsageCard: () => <div data-testid="assistant-usage-card" />,
}));
vi.mock("./queries", () => ({
  useKnowledgeDocuments: () => ({
    data: mocks.docs,
    isLoading: false,
    isError: false,
    refetch: mocks.refetch,
  }),
  useUploadKnowledgeDocument: () => ({
    mutateAsync: mocks.upload,
    isPending: false,
  }),
  useRetryKnowledgeDocument: () => ({ mutate: mocks.retry, isPending: false }),
}));

describe("OrganizationKnowledgePage", () => {
  beforeEach(() => {
    mocks.upload.mockReset().mockResolvedValue(undefined);
    mocks.retry.mockReset();
    mocks.docs = [];
  });

  it("submits the selected file, title and normalized tags", async () => {
    const file = new File(["handbook"], "handbook.txt", { type: "text/plain" });
    render(<OrganizationKnowledgePage />);
    const fileInput = screen.getByLabelText(/Document file/);
    fireEvent.change(fileInput, { target: { files: [file] } });
    expect(
      screen.getByRole("button", { name: /Upload and process/ }),
    ).not.toBeDisabled();
    fireEvent.change(screen.getByLabelText(/Display title/), {
      target: { value: " Resident handbook " },
    });
    fireEvent.change(screen.getByLabelText(/Tags/), {
      target: { value: " residents, policies, residents " },
    });
    const form = screen
      .getByRole("button", { name: /Upload and process/ })
      .closest("form");
    expect(form).not.toBeNull();
    fireEvent.submit(form!);

    await waitFor(() =>
      expect(mocks.upload).toHaveBeenCalledWith({
        file,
        title: "Resident handbook",
        tags: ["residents", "policies"],
      }),
    );
  });

  it("shows lifecycle information and retry action for failures", () => {
    const failed = {
      id: "doc-1",
      title: "Resident handbook",
      scope: "organization" as const,
      created_at: "2026-12-17T10:00:00Z",
      updated_at: "2026-12-17T10:00:00Z",
      latest_version: {
        id: "version-1",
        version: 1,
        filename: "handbook.pdf",
        content_type: "application/pdf",
        size_bytes: 100,
        tags: ["policies"],
        status: "failed" as const,
        error_code: "processing_failed",
        created_at: "2026-12-17T10:00:00Z",
        processed_at: null,
      },
    };
    mocks.docs = [failed];
    render(<OrganizationKnowledgePage />);
    expect(screen.getByText("Failed")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Retry/ }));
    expect(mocks.retry).toHaveBeenCalledWith({
      documentId: "doc-1",
      versionId: "version-1",
    });
  });
});
