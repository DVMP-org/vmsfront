"use client";

import { FormEvent, useMemo, useState } from "react";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Layers3, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@dvmp-org/ui";
import { Input } from "@/components/ui/Input";
import { FormDrawer } from "@/components/ui/form/FormDrawer";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import { AttachmentManager } from "@/features/files/components/AttachmentManager";
import { placeGroupsApi, type PlaceGroup } from "@/features/place-groups/api";
import { useAppStore } from "@/store/app-store";
import {
  useHospitalityRooms,
  useRoomCategories,
  roomCategoryKeys,
  hospitalityRoomKeys,
} from "../queries";

/**
 * The categories a room is sold as.
 *
 * A category is a Place group, but this page is written for the desk that runs a
 * hotel rather than for whoever maintains grouping for charges: here a category
 * exists to be attached to rooms, and it is allowed to exist before any room
 * does. That is the point — a new property starts by deciding what it sells.
 *
 * The room count is derived from the rooms themselves rather than stored on the
 * category. A count column that someone has to remember to update is a count
 * column that is eventually wrong.
 */
export function RoomCategoriesWorkspace({ canManage }: { canManage: boolean }) {
  const selectedSite = useAppStore((state) => state.selectedSite);
  const client = useQueryClient();
  const categories = useRoomCategories();
  const rooms = useHospitalityRooms();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<PlaceGroup | null>(null);

  const counts = useMemo(() => {
    const tally = new Map<string, number>();
    for (const room of rooms.data ?? []) {
      if (!room.place_group_id) continue;
      tally.set(room.place_group_id, (tally.get(room.place_group_id) ?? 0) + 1);
    }
    return tally;
  }, [rooms.data]);

  const columns: Column<PlaceGroup>[] = [
    {
      key: "category",
      header: "Category",
      minWidth: 280,
      accessor: (group) => (
        <span className="flex items-center gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-[var(--vms-radius-control)] bg-[var(--vms-surface-subtle)]">
            <Layers3 className="h-4 w-4" aria-hidden="true" />
          </span>
          <span>
            <strong className="block">{group.name}</strong>
            <span className="block text-xs text-[var(--vms-ink-muted)]">
              {group.description || "No description"}
            </span>
          </span>
        </span>
      ),
    },
    {
      key: "rooms",
      header: "Rooms",
      minWidth: 110,
      accessor: (group) => {
        const count = counts.get(group.id) ?? 0;
        return (
          <span className={count === 0 ? "text-[var(--vms-ink-muted)]" : ""}>
            {count === 0
              ? "No rooms yet"
              : `${count} room${count === 1 ? "" : "s"}`}
          </span>
        );
      },
    },
    {
      key: "actions",
      header: "",
      mobileHide: true,
      minWidth: 100,
      accessor: (group) =>
        canManage ? (
          <div className="flex justify-end">
            <Button size="sm" variant="ghost" onClick={() => setEditing(group)}>
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              Edit
            </Button>
          </div>
        ) : null,
    },
  ];

  if (categories.isError) {
    return (
      <InlineAlert
        tone="danger"
        title="Room categories could not be loaded"
        action={
          <Button
            variant="outline"
            size="sm"
            onClick={() => categories.refetch()}
          >
            Retry
          </Button>
        }
      >
        {parseApiError(categories.error).message}
      </InlineAlert>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {canManage ? (
        <div className="flex justify-end">
          <span
            data-guide-target="page:primary-action"
            className="inline-flex"
          >
            <Button size="sm" onClick={() => setCreating(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              New category
            </Button>
          </span>
        </div>
      ) : null}

      <DataTable
        data={categories.data ?? []}
        columns={columns}
        tableLabel="Room categories"
        searchPlaceholder="Search categories"
        isLoading={categories.isPending || rooms.isPending}
        emptyMessage={
          canManage
            ? "No room categories yet. Add the room types this Site offers; you can assign rooms as inventory is entered."
            : "No room categories have been configured for this Site."
        }
        mobileSummary={(group) => (
          <div className="space-y-2">
            <strong>{group.name}</strong>
            <p className="text-xs text-[var(--vms-ink-muted)]">
              {counts.get(group.id) ?? 0} rooms ·{" "}
              {group.description || "No description"}
            </p>
            {canManage ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setEditing(group)}
              >
                Edit {group.name}
              </Button>
            ) : null}
          </div>
        )}
      />

      {creating || editing ? (
        <CategoryDrawer
          key={`${selectedSite?.id ?? "none"}:${editing?.id ?? "new"}`}
          group={editing}
          siteId={selectedSite?.id ?? ""}
          onClose={() => {
            setCreating(false);
            setEditing(null);
          }}
          onSaved={async (message) => {
            setCreating(false);
            setEditing(null);
            await Promise.all([
              client.invalidateQueries({ queryKey: roomCategoryKeys.all }),
              // The room form's picker reads this, so a new category has to show
              // up there without a reload.
              client.invalidateQueries({ queryKey: hospitalityRoomKeys.all }),
            ]);
            toast.success(message);
          }}
        />
      ) : null}
    </div>
  );
}

/**
 * Create or rename a category.
 *
 * Deliberately short: a name and a description. Assigning rooms happens on the
 * room, because that is where the decision is made — and requiring a room here
 * would make it impossible to set up a property before its rooms are entered.
 */
function CategoryDrawer({
  group,
  siteId,
  onClose,
  onSaved,
}: {
  group: PlaceGroup | null;
  siteId: string;
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
}) {
  const [name, setName] = useState(group?.name ?? "");
  const [description, setDescription] = useState(group?.description ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const mutation = useMutation({
    mutationFn: async () => {
      const trimmed = name.trim();
      return group
        ? placeGroupsApi.update(group.id, {
            name: trimmed,
            description: description.trim() || null,
          })
        : placeGroupsApi.create({
            site_id: siteId,
            name: trimmed,
            description: description.trim() || null,
            // No rooms yet: the category is the thing being set up.
            place_ids: [],
          });
    },
    onSuccess: () =>
      void onSaved(group ? "Category renamed." : "Category created."),
  });
  const requestError = mutation.isError ? parseApiError(mutation.error) : null;
  const mappedRequestErrors = requestError
    ? mapApiFieldErrors(requestError.fieldErrors, {
        name: "category-name",
        description: "category-description",
      })
    : { errors: {}, hasUnmappedErrors: false };
  const fieldErrors = { ...mappedRequestErrors.errors, ...errors };
  const requestErrorAlert =
    requestError &&
    (mappedRequestErrors.hasUnmappedErrors ||
      !Object.keys(mappedRequestErrors.errors).length)
      ? requestError.message
      : null;

  function clearFieldError(fieldId: string) {
    setErrors((current) => {
      if (!current[fieldId]) return current;
      const next = { ...current };
      delete next[fieldId];
      return next;
    });
    if (mutation.isError) mutation.reset();
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (mutation.isError) mutation.reset();
    const trimmed = name.trim();
    if (!trimmed) {
      setErrors({ "category-name": "A category needs a name." });
      return;
    }
    setErrors({});
    mutation.mutate();
  }

  return (
    <FormDrawer
      isOpen
      onClose={onClose}
      onSubmit={submit}
      title={group ? "Rename category" : "New category"}
      description={
        group
          ? "Renaming updates every room in this category."
          : "Rooms can be added to it now or later."
      }
      submitLabel={group ? "Save category" : "Create category"}
      isSubmitting={mutation.isPending}
      canSubmit={Boolean(name.trim())}
      error={requestErrorAlert}
      size="md"
    >
      <div className="space-y-4">
        <Input
          id="category-name"
          label="Category name"
          name="name"
          required
          error={fieldErrors["category-name"]}
          value={name}
          onChange={(event) => {
            setName(event.currentTarget.value);
            clearFieldError("category-name");
          }}
          placeholder="Deluxe Super"
        />
        <Input
          id="category-description"
          label="Description"
          name="description"
          error={fieldErrors["category-description"]}
          value={description}
          onChange={(event) => {
            setDescription(event.currentTarget.value);
            clearFieldError("category-description");
          }}
          placeholder="King bed, city view, sleeps two"
        />
        {group ? (
          <div className="border-t border-[var(--vms-line)] pt-4">
            <AttachmentManager
              entityType="place_group"
              entityId={group.id}
              category="gallery"
              variant="gallery"
              isPublic
              title="Category photos"
              description="Public photos guests see for this room category."
            />
          </div>
        ) : null}
      </div>
    </FormDrawer>
  );
}
