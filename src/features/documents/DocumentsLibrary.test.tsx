import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { apiClient } from "@/lib/api-client";

import { documentsApi } from "./api";
import { DocumentsLibrary } from "./DocumentsLibrary";
import { PlaceDocumentsSection } from "./PlaceDocumentsSection";
import type { LibraryDocument } from "./types";

const siteDocuments = "/admin/sites/site-1/documents";

const navigationMocks = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: navigationMocks.replace }),
  usePathname: () => "/admin/sites/site-1/documents",
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
vi.mock("@/lib/api-client", () => ({
  apiClient: { get: vi.fn(), post: vi.fn() },
}));
vi.mock("./api", async () => {
  const actual = await vi.importActual<typeof import("./api")>("./api");
  return {
    ...actual,
    documentsApi: {
      ...actual.documentsApi,
      listSite: vi.fn(),
      listPlace: vi.fn(),
      listFolders: vi.fn(),
      listTemplates: vi.fn(),
      acknowledgements: vi.fn(),
    },
  };
});
vi.mock("@/features/context/use-site-access", () => ({
  useSiteAccess: () => ({
    workspace: { isPending: false },
    allowed: () => true,
  }),
}));
vi.mock("@/features/places/api", () => ({
  placesApi: { tree: vi.fn().mockResolvedValue([]) },
}));
vi.mock("@/store/app-store", () => ({
  useAppStore: (
    selector: (state: {
      selectedSite: { id: string; name: string };
    }) => unknown,
  ) => selector({ selectedSite: { id: "site-1", name: "Harbour Estate" } }),
}));
vi.mock("@/features/files/api", () => ({
  attachmentUrl: (url: string) => url,
  fileApi: {
    upload: vi.fn().mockResolvedValue({
      file_id: "new-file",
      original_name: "House rules.pdf",
      size_bytes: 100,
    }),
  },
}));
vi.mock("@/features/files/components/FileUploader", () => ({
  FileUploader: ({
    onUpload,
  }: {
    onUpload: (file: File, onProgress: () => void) => Promise<void>;
  }) => (
    <button
      type="button"
      onClick={() =>
        void onUpload(new File(["rules"], "House rules.pdf"), () => {})
      }
    >
      Choose file
    </button>
  ),
}));

const expired = {
  id: "rules",
  title: "House rules",
  category: "policy",
  description: null,
  original_name: "House rules.pdf",
  mime_type: "application/pdf",
  size_bytes: 100,
  url: "https://files.example/rules",
  expires_on: "2026-12-01",
  requires_acknowledgement: true,
  acknowledgement_count: 101,
  is_template: false,
} satisfies Partial<LibraryDocument>;

function paginated<T>(
  items: T[],
  page = 1,
  totalPages = 1,
  total = items.length,
  pageSize = 50,
) {
  return {
    data: { items, page, total, page_size: pageSize, total_pages: totalPages },
  };
}

function renderWithQueries(component: React.ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={client}>{component}</QueryClientProvider>,
  );
}

describe("Document library", () => {
  beforeEach(() => {
    vi.mocked(apiClient.get).mockReset();
    vi.mocked(apiClient.post).mockReset();
    vi.mocked(documentsApi.listFolders).mockResolvedValue([]);
    vi.mocked(documentsApi.listTemplates).mockResolvedValue([]);
    vi.mocked(documentsApi.listPlace).mockResolvedValue({
      items: [expired as LibraryDocument],
      page: 1,
      total: 1,
      page_size: 50,
      total_pages: 1,
    });
    vi.mocked(documentsApi.acknowledgements).mockResolvedValue({
      items: [],
      page: 1,
      total: 0,
      page_size: 100,
      total_pages: 1,
    });
  });

  afterEach(() => vi.unstubAllEnvs());

  it("preserves date-only expiries on both the Site and Place views west of UTC", async () => {
    vi.stubEnv("TZ", "America/Los_Angeles");
    expect(new Date("2026-12-01T00:00:00Z").getDate()).toBe(30);
    vi.mocked(documentsApi.listSite).mockResolvedValue({
      items: [expired as LibraryDocument],
      page: 1,
      total: 1,
      page_size: 50,
      total_pages: 1,
    });
    renderWithQueries(
      <>
        <DocumentsLibrary />
        <PlaceDocumentsSection placeId="place-1" />
      </>,
    );

    await waitFor(() => expect(documentsApi.listSite).toHaveBeenCalled());

    const expected = new Date(2026, 11, 1).toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
    await waitFor(() =>
      expect(screen.getAllByText(`Expires ${expected}`)).toHaveLength(2),
    );
  });

  it("offers templates from later library pages and submits the chosen template", async () => {
    vi.mocked(documentsApi.listSite).mockResolvedValue({
      items: [expired as LibraryDocument],
      page: 1,
      total: 51,
      page_size: 50,
      total_pages: 2,
    });
    vi.mocked(documentsApi.listTemplates).mockResolvedValue([
      { id: "template-1", title: "Estate agreement" },
    ]);
    vi.mocked(apiClient.post).mockResolvedValue({ data: expired });
    renderWithQueries(<DocumentsLibrary />);

    expect(
      await screen.findByRole("button", { name: "Preview House rules" }),
    ).toBeInTheDocument();
    expect(documentsApi.listSite).toHaveBeenCalledWith(
      "site-1",
      expect.objectContaining({ page: 1, page_size: 50 }),
      expect.anything(),
    );
    fireEvent.click(screen.getByRole("button", { name: "Add or upload" }));
    fireEvent.click(await screen.findByRole("button", { name: "Choose file" }));
    const picker = await screen.findByRole("combobox", {
      name: "Based on template",
    });
    expect(
      await within(picker).findByRole("option", { name: "Estate agreement" }),
    ).toBeInTheDocument();
    expect(
      within(picker).queryByRole("option", { name: "House rules" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("51 documents · page 1 of 2")).toBeInTheDocument();

    fireEvent.change(picker, { target: { value: "template-1" } });
    fireEvent.click(screen.getByRole("button", { name: "Add to library" }));
    await waitFor(() =>
      expect(apiClient.post).toHaveBeenCalledWith(
        siteDocuments,
        expect.objectContaining({ template_document_id: "template-1" }),
      ),
    );
  });

  it("navigates acknowledgement pages and resets to page one for another document", async () => {
    vi.mocked(documentsApi.listSite).mockResolvedValue({
      items: [
        expired as LibraryDocument,
        {
          ...expired,
          id: "notice",
          title: "Estate notice",
          acknowledgement_count: 1,
        } as LibraryDocument,
      ],
      page: 1,
      total: 2,
      page_size: 50,
      total_pages: 1,
    });
    vi.mocked(documentsApi.acknowledgements).mockImplementation(
      async (_siteId, documentId, params) => {
        const party =
          documentId === "notice"
            ? "Notice resident"
            : params.page === 1
              ? "First-page resident"
              : "101st resident";
        return {
          items: [
            {
              id: party,
              party_name: party,
              acknowledged_at: "2026-12-01T00:00:00Z",
            },
          ],
          page: params.page,
          total: party === "Notice resident" ? 1 : 101,
          page_size: 100,
          total_pages: party === "Notice resident" ? 1 : 2,
        };
      },
    );
    renderWithQueries(<DocumentsLibrary />);

    const rulesPreview = await screen.findByRole("button", {
      name: "Preview House rules",
    });
    fireEvent.click(rulesPreview.closest("article")?.querySelector("summary")!);
    fireEvent.click(
      await screen.findByRole("button", { name: "Acknowledgements (101)" }),
    );
    const panel = within(
      screen.getByRole("region", { name: "Document acknowledgements" }),
    );
    expect(await panel.findByText("First-page resident")).toBeInTheDocument();
    expect(panel.getByRole("button", { name: "Previous" })).toBeDisabled();
    fireEvent.click(panel.getByRole("button", { name: "Next" }));

    expect(await panel.findByText("101st resident")).toBeInTheDocument();
    expect(
      panel.getByText("101 acknowledgements · page 2 of 2"),
    ).toBeInTheDocument();
    expect(panel.getByRole("button", { name: "Next" })).toBeDisabled();
    fireEvent.click(panel.getByRole("button", { name: "Previous" }));
    expect(await panel.findByText("First-page resident")).toBeInTheDocument();
    fireEvent.click(panel.getByRole("button", { name: "Next" }));
    await panel.findByText("101st resident");

    fireEvent.click(
      screen
        .getByRole("button", { name: "Preview Estate notice" })
        .closest("article")
        ?.querySelector("summary")!,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Acknowledgements (1)" }),
    );
    const nextPanel = within(
      screen.getByRole("region", { name: "Document acknowledgements" }),
    );
    expect(await nextPanel.findByText("Notice resident")).toBeInTheDocument();
    expect(nextPanel.queryByText("101st resident")).not.toBeInTheDocument();
    expect(documentsApi.acknowledgements).toHaveBeenCalledWith(
      "site-1",
      "notice",
      { page: 1, page_size: 100 },
    );
  });
});
