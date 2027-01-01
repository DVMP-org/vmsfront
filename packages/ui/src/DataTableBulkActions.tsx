"use client";

import { Button } from "./Button";
import type { BulkAction } from "./DataTable.types";
import { cn } from "./utils";
import { IconCheckSquare, IconX } from "./icons";

export function DataTableBulkActions({
  selectedCount,
  actions,
  onAction,
  onClear,
}: {
  selectedCount: number;
  actions: BulkAction[];
  onAction: (action: BulkAction) => void;
  onClear: () => void;
}) {
  if (selectedCount === 0 || actions.length === 0) return null;

  return (
    <section
      aria-label="Selected row actions"
      className="vms-ui-datatable-bulk"
    >
      <div className="vms-ui-datatable-bulk__count">
        <IconCheckSquare className="vms-ui-icon" />
        <span aria-live="polite">
          {selectedCount} {selectedCount === 1 ? "item" : "items"} selected
        </span>
      </div>
      <div className="vms-ui-datatable-bulk__actions">
        {actions.map((action, index) => (
          <Button
            key={`${action.label}-${index}`}
            variant={action.variant || "outline"}
            size="sm"
            onClick={() => onAction(action)}
            aria-label={action.label}
            className={cn(
              "vms-ui-datatable-bulk__action",
              action.variant === "destructive" &&
                "vms-ui-datatable-bulk__action--destructive",
            )}
          >
            {action.icon ? (
              <action.icon className="vms-ui-datatable-bulk__action-icon" />
            ) : null}
            <span>{action.label}</span>
          </Button>
        ))}
        <Button
          variant="ghost"
          size="sm"
          onClick={onClear}
          className="vms-ui-datatable-bulk__clear"
        >
          <IconX className="vms-ui-icon" />
          <span>Clear</span>
        </Button>
      </div>
    </section>
  );
}
