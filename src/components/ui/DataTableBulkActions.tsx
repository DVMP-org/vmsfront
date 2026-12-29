"use client";

import { CheckSquare, X } from "lucide-react";

import { Button } from "@/components/ui/Button";
import type { BulkAction } from "./DataTable";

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
      className="flex flex-col gap-3 rounded-[var(--vms-radius-surface)] bg-[var(--vms-action)] px-3 py-3 text-white sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-center gap-2">
        <CheckSquare className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
        <span className="text-sm font-medium" aria-live="polite">
          {selectedCount} {selectedCount === 1 ? "item" : "items"} selected
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {actions.map((action, index) => (
          <Button
            key={`${action.label}-${index}`}
            variant={action.variant || "outline"}
            size="sm"
            onClick={() => onAction(action)}
            aria-label={action.label}
            className={
              action.variant === "destructive"
                ? "min-h-11 gap-1.5 border-red-300/40 bg-transparent px-2.5 text-xs text-red-100 hover:bg-red-400/15 hover:text-white sm:min-h-9 sm:text-sm"
                : "min-h-11 gap-1.5 border-white/20 bg-white/5 px-2.5 text-xs text-white hover:bg-white/15 hover:text-white sm:min-h-9 sm:text-sm"
            }
          >
            {action.icon ? (
              <action.icon
                className="h-3.5 w-3.5 sm:h-4 sm:w-4"
                aria-hidden="true"
              />
            ) : null}
            <span className="hidden xs:inline">{action.label}</span>
            <span className="xs:hidden">{action.label.split(" ")[0]}</span>
          </Button>
        ))}
        <Button
          variant="ghost"
          size="sm"
          onClick={onClear}
          className="min-h-11 gap-1.5 px-2 text-white hover:bg-white/10 hover:text-white sm:min-h-9"
        >
          <X className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
          <span className="hidden xs:inline">Clear</span>
        </Button>
      </div>
    </section>
  );
}
