"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Modal } from "@/components/ui/Modal";
import {
  Field,
  fieldControlClassName as controlClass,
} from "@/components/ui/form/Field";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import { useCreateDocumentFolder } from "./queries";
import type { LibraryDocumentFolder } from "./types";

export function NewFolderDialog({
  siteId,
  activeFolder,
  folders,
  onClose,
}: {
  siteId: string;
  activeFolder: LibraryDocumentFolder | null;
  folders: LibraryDocumentFolder[];
  onClose: () => void;
}) {
  const createFolder = useCreateDocumentFolder(siteId);
  const [folderName, setFolderName] = useState("");
  const [nameError, setNameError] = useState("");
  const [formError, setFormError] = useState("");
  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Create folder"
      description={
        activeFolder
          ? `Create a subfolder in ${activeFolder.name}.`
          : "Create a folder at the Site root."
      }
      size="sm"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="new-document-folder"
            isLoading={createFolder.isPending}
            disabled={
              !folderName.trim() || Boolean(activeFolder?.parent_folder_id)
            }
          >
            Create folder
          </Button>
        </div>
      }
    >
      <form
        id="new-document-folder"
        className="space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!folderName.trim()) {
            setNameError("Enter a folder name.");
            setFormError("");
            return;
          }
          setNameError("");
          setFormError("");
          try {
            await createFolder.mutateAsync({
              name: folderName.trim(),
              parent_folder_id: activeFolder?.id ?? null,
            });
            setFolderName("");
            onClose();
          } catch (cause) {
            const parsed = parseApiError(cause);
            const mapped = mapApiFieldErrors(parsed.fieldErrors, {
              name: "folder-name",
            });
            setNameError(mapped.errors["folder-name"] ?? "");
            setFormError(
              mapped.hasUnmappedErrors || !Object.keys(mapped.errors).length
                ? parsed.message
                : "",
            );
          }
        }}
      >
        <div className="rounded-lg bg-[var(--vms-surface-subtle)] px-3 py-2 text-sm text-[var(--vms-ink-muted)]">
          Location:{" "}
          {activeFolder
            ? `${activeFolder.parent_folder_id ? `${folders.find((folder) => folder.id === activeFolder.parent_folder_id)?.name} / ` : ""}${activeFolder.name}`
            : "Site root"}
        </div>
        <Field
          id="folder-name"
          label="Folder name"
          required
          error={nameError}
        >
          {(control) => (
            <input
              {...control}
              autoFocus
              className={controlClass}
              value={folderName}
              onChange={(event) => {
                setFolderName(event.target.value);
                setNameError("");
              }}
              maxLength={120}
              placeholder="e.g. Lease agreements"
            />
          )}
        </Field>
        {formError ? (
          <InlineAlert tone="danger" title="Folder was not created">
            {formError}
          </InlineAlert>
        ) : null}
        {activeFolder?.parent_folder_id ? (
          <p className="text-xs text-[var(--vms-danger)]">
            Folders can be nested one level. Create new folders at the root.
          </p>
        ) : null}
      </form>
    </Modal>
  );
}
