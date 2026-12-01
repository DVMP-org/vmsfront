"use client";

import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";

import { Button } from "@/components/ui/Button";

export function DataTablePagination({
  page,
  pageSize,
  pageSizeOptions,
  onPageSizeChange,
  showPagination,
  total,
  totalPages,
  compact,
  onPageChange,
  isFetching,
}: {
  page: number;
  pageSize: number;
  pageSizeOptions: number[];
  onPageSizeChange?: (pageSize: number) => void;
  showPagination: boolean;
  total: number;
  totalPages: number;
  compact: boolean;
  onPageChange: (page: number) => void;
  isFetching: boolean;
}) {
  if (!showPagination) {
    return (
      <div className="text-center text-xs text-[var(--vms-ink-muted)] sm:text-sm">
        Showing {total} result{total !== 1 ? "s" : ""}
      </div>
    );
  }

  const safeTotalPages = Math.max(totalPages, 1);
  const maxPages = compact ? 3 : 5;
  const firstPage = Math.max(
    1,
    Math.min(page - Math.floor(maxPages / 2), safeTotalPages - maxPages + 1),
  );
  const pageNumbers =
    total === 0
      ? []
      : Array.from(
          { length: Math.min(maxPages, safeTotalPages) },
          (_, index) => firstPage + index,
        );

  return (
    <nav
      aria-label="Register pagination"
      className="flex flex-col gap-3 border-t border-[var(--vms-line)] pt-3 xs:flex-row xs:items-center xs:justify-between"
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[var(--vms-ink-muted)] sm:text-sm">
        <label className="flex items-center gap-2">
          <span className="whitespace-nowrap">Rows per page</span>
          <select
            value={pageSize}
            onChange={(event) => onPageSizeChange?.(Number(event.target.value))}
            className="h-11 w-[76px] rounded-md border border-[var(--vms-line-strong)] bg-[var(--vms-surface)] px-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)] sm:h-9 sm:w-[70px]"
            disabled={!onPageSizeChange || isFetching}
          >
            {pageSizeOptions.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
        <span className="tabular-nums" aria-live="polite">
          <span className="hidden sm:inline">
            Showing {total === 0 ? 0 : (page - 1) * pageSize + 1} to{" "}
            {Math.min(page * pageSize, total)} of {total} results
          </span>
          <span className="sm:hidden">
            Page {total === 0 ? 0 : page} of {total === 0 ? 0 : safeTotalPages}
          </span>
        </span>
      </div>

      <div className="flex items-center justify-center gap-1 sm:justify-end">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(1)}
          disabled={page <= 1 || isFetching}
          className="hidden h-11 w-11 p-0 xs:flex sm:h-9 sm:w-9"
          aria-label="First page"
        >
          <ChevronsLeft className="h-4 w-4" />
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={page <= 1 || isFetching}
          className="h-11 w-11 p-0 sm:h-9 sm:w-9"
          aria-label="Previous page"
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        {pageNumbers.map((pageNumber) => (
          <Button
            key={pageNumber}
            variant={page === pageNumber ? "primary" : "outline"}
            size="sm"
            onClick={() => onPageChange(pageNumber)}
            disabled={isFetching}
            className="min-h-11 min-w-11 px-2 text-xs sm:min-h-9 sm:min-w-9"
            aria-label={`Page ${pageNumber}`}
            aria-current={page === pageNumber ? "page" : undefined}
          >
            {pageNumber}
          </Button>
        ))}
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(Math.min(safeTotalPages, page + 1))}
          disabled={page >= safeTotalPages || isFetching}
          className="h-11 w-11 p-0 sm:h-9 sm:w-9"
          aria-label="Next page"
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(safeTotalPages)}
          disabled={page >= safeTotalPages || isFetching}
          className="hidden h-11 w-11 p-0 xs:flex sm:h-9 sm:w-9"
          aria-label="Last page"
        >
          <ChevronsRight className="h-4 w-4" />
        </Button>
      </div>
    </nav>
  );
}
