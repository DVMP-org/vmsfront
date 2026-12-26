"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useCreateDocumentFolder } from "./queries";
import type { LibraryDocumentFolder } from "./types";
import {
  DocumentFormField as Field,
  documentControlClass as controlClass,
} from "./DocumentFormField";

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
                  <Button
                    variant="outline"
                    onClick={onClose}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    form="new-document-folder"
                    isLoading={createFolder.isPending}
                    disabled={
                      !folderName.trim() ||
                      Boolean(activeFolder?.parent_folder_id)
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
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!folderName.trim()) return;
                  createFolder.mutate(
                    {
                      name: folderName.trim(),
                      parent_folder_id: activeFolder?.id ?? null,
                    },
                    {
                      onSuccess: () => {
                        setFolderName("");
                        onClose();
                      },
                    },
                  );
                }}
              >
                <div className="rounded-lg bg-[var(--vms-surface-subtle)] px-3 py-2 text-sm text-[var(--vms-ink-muted)]">
                  Location:{" "}
                  {activeFolder
                    ? `${activeFolder.parent_folder_id ? `${folders.find((folder) => folder.id === activeFolder.parent_folder_id)?.name} / ` : ""}${activeFolder.name}`
                    : "Site root"}
                </div>
                <Field label="Folder name">
                  <input
                    autoFocus
                    className={controlClass}
                    value={folderName}
                    onChange={(event) => setFolderName(event.target.value)}
                    maxLength={120}
                    placeholder="e.g. Lease agreements"
                  />
                </Field>
                {activeFolder?.parent_folder_id ? (
                  <p className="text-xs text-[var(--vms-danger)]">
                    Folders can be nested one level. Create new folders at the
                    root.
                  </p>
                ) : null}
              </form>
            </Modal>
  );
}
