import type { BulkAction } from "./DataTable.types";
export declare function DataTableBulkActions({ selectedCount, actions, onAction, onClear, }: {
    selectedCount: number;
    actions: BulkAction[];
    onAction: (action: BulkAction) => void;
    onClear: () => void;
}): import("react/jsx-runtime").JSX.Element | null;
