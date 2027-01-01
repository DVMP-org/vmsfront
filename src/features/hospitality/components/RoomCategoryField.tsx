"use client";

import { useState } from "react";
import { Plus } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Input } from "@/components/ui/Input";
import { fieldControlClassName } from "@/components/ui/form/Field";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import type { PlaceGroup } from "@/features/place-groups/api";
import { useCreateRoomCategory } from "../queries";

/**
 * Which category the room is sold as, with the ability to create one here.
 *
 * A desk entering its first rooms is exactly when categories do not exist yet,
 * and sending somebody to another page to create one and back again is how a
 * room ends up uncategorised. So when the list is empty the field offers to make
 * the first category, and it does the same when it is not.
 *
 * The category is a Place group; this is the hospitality vocabulary for it, and
 * the vocabulary is the only thing that differs.
 */
export function RoomCategoryField({
  value,
  onChange,
  categories,
  isLoading,
  siteId,
  canEdit,
}: {
  value: string;
  onChange: (categoryId: string) => void;
  categories: PlaceGroup[];
  isLoading: boolean;
  siteId: string;
  canEdit: boolean;
}) {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const create = useCreateRoomCategory();

  function submit() {
    const trimmed = name.trim();
    if (!trimmed || !siteId || create.isPending) return;
    create.mutate(
      { siteId, name: trimmed },
      {
        onSuccess: (created) => {
          onChange(created.id);
          setCreating(false);
          setName("");
          setError(null);
          setFormError(null);
        },
        onError: (cause) => {
          const parsed = parseApiError(cause);
          const mapped = mapApiFieldErrors(parsed.fieldErrors, {
            name: "new-room-category-name",
          });
          setError(mapped.errors["new-room-category-name"] ?? null);
          setFormError(
            mapped.hasUnmappedErrors || !Object.keys(mapped.errors).length
              ? parsed.message
              : null,
          );
        },
      },
    );
  }

  const noneYet = !isLoading && categories.length === 0;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor="room-category"
          className="text-sm font-medium text-[var(--vms-ink)]"
        >
          Room category
        </label>
        {canEdit && !creating ? (
          <button
            type="button"
            onClick={() => {
              setCreating(true);
              setError(null);
              setFormError(null);
            }}
            className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-[var(--vms-accent)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
          >
            <Plus aria-hidden="true" className="h-3.5 w-3.5" />
            New category
          </button>
        ) : null}
      </div>

      <select
        id="room-category"
        name="place_group_id"
        className={fieldControlClassName}
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
        disabled={isLoading}
      >
        <option value="">
          {isLoading ? "Loading categories…" : "Not categorised"}
        </option>
        {categories.map((category) => (
          <option key={category.id} value={category.id}>
            {category.name}
          </option>
        ))}
      </select>

      <p className="text-xs text-[var(--vms-ink-muted)]">
        {noneYet
          ? "No categories yet — create the first one and it will be selected here."
          : "What guests book. The room itself is assigned later."}
      </p>

      {creating ? (
        <div className="flex flex-col gap-2 rounded-lg border border-[var(--vms-border)] bg-[var(--vms-surface-muted)] p-3">
          {formError ? (
            <InlineAlert
              tone="danger"
              title="Category was not created"
              onDismiss={() => setFormError(null)}
            >
              {formError}
            </InlineAlert>
          ) : null}
          <Input
            id="new-room-category-name"
            label="New category name"
            name="new_category"
            autoFocus
            error={error ?? undefined}
            value={name}
            onChange={(event) => {
              setName(event.currentTarget.value);
              setError(null);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                submit();
              }
            }}
            placeholder="Deluxe Super"
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setCreating(false);
                setError(null);
                setFormError(null);
              }}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={submit}
              size="sm"
              disabled={!name.trim() || !siteId || create.isPending}
              isLoading={create.isPending}
            >
              Create category
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
