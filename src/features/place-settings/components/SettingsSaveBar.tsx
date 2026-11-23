"use client";

import { Button } from "@/components/ui/Button";

/**
 * Sticky footer that only appears when the form has unsaved changes, so the
 * page never shows a save button that would do nothing.
 */
export function SettingsSaveBar({
  isSaving,
  onDiscard,
  onSave,
}: {
  isSaving: boolean;
  onDiscard: () => void;
  onSave: () => void;
}) {
  return (
    <div className="pointer-events-none sticky bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 flex justify-end">
      <div className="pointer-events-auto grid w-full grid-cols-2 gap-2 rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-2 shadow-[var(--vms-shadow-overlay)] sm:flex sm:w-auto sm:items-center sm:gap-2 sm:rounded-full sm:p-1.5 sm:pl-3">
        <span className="col-span-full text-xs text-[var(--vms-ink-muted)] sm:col-span-auto">
          Unsaved changes
        </span>
        <Button
          variant="ghost"
          size="sm"
          className="min-h-11 sm:min-h-9"
          onClick={onDiscard}
          disabled={isSaving}
        >
          Discard
        </Button>
        <Button
          size="sm"
          className="min-h-11 sm:min-h-9"
          isLoading={isSaving}
          onClick={onSave}
        >
          Save changes
        </Button>
      </div>
    </div>
  );
}
