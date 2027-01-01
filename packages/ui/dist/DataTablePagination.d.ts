export declare function DataTablePagination({ page, pageSize, pageSizeOptions, onPageSizeChange, showPagination, total, totalPages, compact, onPageChange, isFetching, }: {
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
}): import("react/jsx-runtime").JSX.Element;
