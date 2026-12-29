import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { EmployeeImportDrawer } from "./EmployeeImportDrawer";

const mocks = vi.hoisted(() => ({
  importRun: vi.fn(),
  imports: vi.fn(),
  startImport: vi.fn(),
  startMutation: {} as Record<string, unknown>,
}));

vi.mock("./queries", () => ({
  useStartSiteEmployeeImport: () => mocks.startMutation,
  useSiteEmployeeImport: (...args: unknown[]) => mocks.importRun(...args),
  useSiteEmployeeImports: (...args: unknown[]) => mocks.imports(...args),
}));

describe("EmployeeImportDrawer", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.startMutation = {
      mutate: mocks.startImport,
      reset: vi.fn(),
      isPending: false,
      isError: false,
      error: null,
    };
    mocks.imports.mockReturnValue({
      data: {
        items: [
          {
            id: "import-old",
            site_id: "site-1",
            job_id: "job-old",
            file_name: "night-shift.csv",
            requested_by_user_id: "admin-1",
            status: "completed",
            total_rows: 3,
            successful_rows: 2,
            failed_rows: 1,
            results: [],
            error_code: null,
            created_at: "2026-01-01T10:00:00Z",
            updated_at: "2026-01-01T10:00:05Z",
            completed_at: "2026-01-01T10:00:05Z",
          },
        ],
        total: 1,
        page: 1,
        page_size: 5,
        total_pages: 1,
      },
      isPending: false,
      isFetching: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    });
    mocks.importRun.mockImplementation(
      (_siteId: string, importId: string | null) =>
        importId === "import-old"
          ? {
              data: {
                id: "import-old",
                site_id: "site-1",
                job_id: "job-old",
                file_name: "night-shift.csv",
                status: "completed",
                total_rows: 3,
                successful_rows: 2,
                failed_rows: 1,
                results: [
                  {
                    row: 2,
                    name: "Bad Role",
                    email: "bad@example.test",
                    success: false,
                    error: "Unknown employee role: nope",
                  },
                ],
                error_code: null,
                created_at: "2026-01-01T10:00:00Z",
                updated_at: "2026-01-01T10:00:05Z",
                completed_at: "2026-01-01T10:00:05Z",
              },
              isError: false,
              error: null,
            }
          : { data: undefined, isError: false, error: null },
    );
  });

  it("lists recent imports and opens a row-results view", async () => {
    render(
      <EmployeeImportDrawer isOpen onClose={() => undefined} siteId="site-1" />,
    );
    expect(screen.getByText("Recent imports")).toBeVisible();
    expect(screen.getByText("night-shift.csv")).toBeVisible();
    expect(screen.getByText(/2 imported, 1 failed/)).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: /night-shift.csv/ }));
    await waitFor(() =>
      expect(mocks.importRun).toHaveBeenLastCalledWith("site-1", "import-old"),
    );
    expect(
      await screen.findByText(/Unknown employee role: nope/),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: /Import another file/ }),
    ).toBeVisible();
  });

  it("validates the selected file extension before importing", () => {
    render(
      <EmployeeImportDrawer isOpen onClose={() => undefined} siteId="site-1" />,
    );
    const input = screen.getByLabelText(/Employee CSV file/i);
    fireEvent.change(input, {
      target: {
        files: [new File(["not csv"], "employees.txt", { type: "text/plain" })],
      },
    });
    expect(
      screen.getByText(/Choose a file with the .csv extension/),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Start import" })).toBeDisabled();
  });
});
