"use client";

import { Button } from "./Button";
import {
  IconChevronLeft,
  IconChevronRight,
  IconChevronsLeft,
  IconChevronsRight,
} from "./icons";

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
      <div className="vms-ui-datatable-pagination__only-total">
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
  const pageNumbers = Array.from(
    { length: Math.min(maxPages, safeTotalPages) },
    (_, index) => firstPage + index,
  );

  return (
    <nav aria-label="Register pagination" className="vms-ui-datatable-pagination">
      <div className="vms-ui-datatable-pagination__controls">
        <label className="vms-ui-datatable-pagination__size">
          <span>Rows per page</span>
          <select
            value={pageSize}
            onChange={(event) => onPageSizeChange?.(Number(event.target.value))}
            className="vms-ui-datatable-pagination__size-select"
            disabled={!onPageSizeChange || isFetching}
          >
            {pageSizeOptions.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
        <span className="vms-ui-datatable-pagination__summary" aria-live="polite">
          <span className="vms-ui-datatable-pagination__summary-wide">
            Showing {total === 0 ? 0 : (page - 1) * pageSize + 1} to{" "}
            {Math.min(page * pageSize, total)} of {total} results
          </span>
          <span className="vms-ui-datatable-pagination__summary-narrow">
            Page {total === 0 ? 0 : page} of {total === 0 ? 0 : safeTotalPages}
          </span>
        </span>
      </div>

      <div className="vms-ui-datatable-pagination__pages">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(1)}
          disabled={page <= 1 || isFetching}
          className="vms-ui-datatable-pagination__page-first"
          aria-label="First page"
        >
          <IconChevronsLeft className="vms-ui-icon" />
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={page <= 1 || isFetching}
          className="vms-ui-datatable-pagination__page-prev"
          aria-label="Previous page"
        >
          <IconChevronLeft className="vms-ui-icon" />
        </Button>
        {pageNumbers.map((pageNumber) => (
          <Button
            key={pageNumber}
            variant={page === pageNumber ? "primary" : "outline"}
            size="sm"
            onClick={() => onPageChange(pageNumber)}
            disabled={isFetching}
            className="vms-ui-datatable-pagination__page-number"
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
          className="vms-ui-datatable-pagination__page-next"
          aria-label="Next page"
        >
          <IconChevronRight className="vms-ui-icon" />
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(safeTotalPages)}
          disabled={page >= safeTotalPages || isFetching}
          className="vms-ui-datatable-pagination__page-last"
          aria-label="Last page"
        >
          <IconChevronsRight className="vms-ui-icon" />
        </Button>
      </div>
    </nav>
  );
}
