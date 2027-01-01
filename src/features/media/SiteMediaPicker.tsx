"use client";

import { useId, useMemo, useRef, useState } from "react";
import {
  Archive,
  Check,
  File,
  FileSpreadsheet,
  FileText,
  Folder,
  Image as ImageIcon,
  Presentation,
  Search,
  Upload,
} from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { attachmentUrl } from "@/features/files/api";
import { formatFileSize } from "@/features/files/lib";
import { useSiteDocumentFolders } from "@/features/documents/queries";

import { useSiteMedia } from "./queries";
import type { SiteMedia, SiteMediaKind } from "./types";

export interface MediaFolder {
  id: string;
  name: string;
  document_count: number;
  parent_folder_id: string | null;
}

export function SiteMediaPicker({
  isOpen,
  onClose,
  siteId,
  kind,
  selectedIds = [],
  isItemSelected,
  onToggleItem,
  selectedFolderIds = [],
  onFolderSelectionChange,
  onUploadFiles,
  canUpload = false,
  disabled = false,
}: {
  isOpen: boolean;
  onClose: () => void;
  siteId?: string | null;
  kind: SiteMediaKind;
  selectedIds?: string[];
  isItemSelected?: (item: SiteMedia) => boolean;
  onToggleItem: (item: SiteMedia, selected: boolean) => void;
  selectedFolderIds?: string[];
  onFolderSelectionChange?: (ids: string[]) => void;
  onUploadFiles?: (files: File[], folderId: string | null) => Promise<void>;
  canUpload?: boolean;
  disabled?: boolean;
}) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [preview, setPreview] = useState<SiteMedia | null>(null);
  const [targetFolder, setTargetFolder] = useState("");
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [inputKey, setInputKey] = useState(0);
  const inputId = useId();
  const uploadErrorId = `${inputId}-upload-error`;
  const inputRef = useRef<HTMLInputElement>(null);
  const folders = useSiteDocumentFolders(
    siteId,
    Boolean(isOpen && siteId && kind !== "images"),
  );
  const media = useSiteMedia(
    siteId,
    kind,
    search,
    page,
    currentFolderId,
    isOpen,
  );
  const rows = media.data?.items ?? [];
  const folderRows: MediaFolder[] = useMemo(
    () =>
      (folders.data ?? []).map((folder) => ({
        id: folder.id,
        name: folder.name,
        document_count: folder.document_count,
        parent_folder_id: folder.parent_folder_id,
      })),
    [folders.data],
  );

  const title =
    kind === "images"
      ? "Image picker"
      : kind === "documents"
        ? "Document picker"
        : "Site media";
  const folderAware = kind !== "images";
  const visibleFolders = folderRows.filter(
    (folder) => folder.parent_folder_id === currentFolderId,
  );
  const currentFolder = folderRows.find(
    (folder) => folder.id === currentFolderId,
  );

  function toggleItem(item: SiteMedia) {
    const isSelected = isItemSelected?.(item) ?? selectedIds.includes(item.id);
    onToggleItem(item, !isSelected);
  }

  async function upload(files: FileList | File[], folderId: string | null) {
    if (!onUploadFiles || !canUpload || disabled) return;
    const list = Array.from(files);
    if (!list.length) return;
    setUploading(true);
    setUploadError(null);
    try {
      await onUploadFiles(list, folderId);
      setPage(1);
      await media.refetch();
    } catch (error) {
      setUploadError(
        error instanceof Error
          ? error.message
          : "Some files could not be uploaded.",
      );
    } finally {
      setUploading(false);
      setInputKey((value) => value + 1);
    }
  }

  function dropProps(folderId: string | null) {
    return {
      onDragOver: (event: React.DragEvent<HTMLElement>) => {
        if (!canUpload || disabled) return;
        event.preventDefault();
        setDragging(true);
      },
      onDragLeave: () => setDragging(false),
      onDrop: (event: React.DragEvent<HTMLElement>) => {
        event.preventDefault();
        setDragging(false);
        void upload(event.dataTransfer.files, folderId);
      },
    };
  }

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={title}
        description="Browse Site-owned files, preview them, upload into a folder, and choose the items this record needs."
        size="xl"
        footer={
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-[var(--vms-ink-muted)]">
              {selectedIds.length + selectedFolderIds.length} selected
            </span>
            <Button type="button" onClick={onClose}>
              Done
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <label className="relative min-w-52 flex-1">
              <Search
                aria-hidden
                className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--vms-ink-muted)]"
              />
              <input
                className="min-h-11 w-full rounded-lg border border-[var(--vms-line)] bg-[var(--vms-surface)] pl-9 pr-3 text-sm"
                value={search}
                placeholder="Search files"
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
              />
            </label>
            {folderAware && folderRows.length ? (
              <label className="text-xs font-medium">
                Upload location
                <select
                  className="mt-1 block min-h-11 rounded-lg border border-[var(--vms-line)] bg-[var(--vms-surface)] px-3 text-sm"
                  value={targetFolder}
                  onChange={(event) => setTargetFolder(event.target.value)}
                >
                  <option value="">Site root</option>
                  {folderRows.map((folder) => (
                    <option key={folder.id} value={folder.id}>
                      {folder.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
          </div>

          {folderAware && currentFolder ? (
            <div className="flex items-center gap-2 text-sm">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setCurrentFolderId(null);
                  setTargetFolder("");
                  setPage(1);
                }}
              >
                Site root
              </Button>
              <span className="text-[var(--vms-ink-muted)]">
                / {currentFolder.name}
              </span>
            </div>
          ) : null}

          {canUpload ? (
            <div
              {...dropProps(targetFolder || null)}
              className={`rounded-xl border border-dashed p-4 transition ${
                uploadError
                  ? "border-[var(--vms-danger)] bg-[var(--vms-danger-subtle)]"
                  : dragging
                    ? "border-[var(--vms-active-accent)] bg-[var(--vms-coral-soft)]"
                    : "border-[var(--vms-line)] bg-[var(--vms-surface-subtle)]"
              }`}
            >
              <input
                key={inputKey}
                type="file"
                multiple
                aria-invalid={uploadError ? true : undefined}
                aria-describedby={uploadError ? uploadErrorId : undefined}
                className="sr-only"
                id={inputId}
                ref={inputRef}
                accept={
                  kind === "images"
                    ? "image/*"
                    : kind === "documents"
                      ? ".pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.ppt,.pptx"
                      : "image/*,.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.ppt,.pptx"
                }
                onChange={(event) => {
                  if (event.target.files)
                    void upload(event.target.files, targetFolder || null);
                }}
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-full bg-[var(--vms-surface)]">
                    <Upload aria-hidden className="size-5" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold">
                      Drop{" "}
                      {kind === "images"
                        ? "images"
                        : kind === "documents"
                          ? "documents"
                          : "files"}{" "}
                      here
                    </p>
                    <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
                      {folderAware
                        ? "Files become Site documents and are placed at the selected location."
                        : "Images are uploaded to this Site and stay available to other image fields."}
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  disabled={disabled || uploading}
                  onClick={() => inputRef.current?.click()}
                >
                  {uploading ? "Uploading…" : "Upload files"}
                </Button>
              </div>
              {uploadError ? (
                <p
                  id={uploadErrorId}
                  className="mt-3 text-sm font-medium text-[var(--vms-danger)]"
                  role="alert"
                >
                  {uploadError}
                </p>
              ) : null}
            </div>
          ) : null}

          {folderAware && visibleFolders.length ? (
            <section>
              <h3 className="mb-2 text-sm font-semibold">Folders</h3>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {visibleFolders.map((folder) => (
                  <div
                    key={folder.id}
                    {...dropProps(folder.id)}
                    className={`flex min-h-20 items-center gap-3 rounded-xl border p-3 text-left transition ${selectedFolderIds.includes(folder.id) ? "border-[var(--vms-active-accent)] bg-[var(--vms-coral-soft)]" : "border-[var(--vms-line)] bg-[var(--vms-surface)] hover:bg-[var(--vms-surface-subtle)]"}`}
                  >
                    <Folder
                      aria-hidden
                      className="size-7 shrink-0 text-[var(--vms-active-accent)]"
                    />
                    <button
                      type="button"
                      className="min-w-0 flex-1 text-left"
                      onClick={() => {
                        setCurrentFolderId(folder.id);
                        setTargetFolder(folder.id);
                        setPage(1);
                      }}
                      aria-label={`Open ${folder.name}`}
                    >
                      <span className="block truncate text-sm font-semibold">
                        {folder.name}
                      </span>
                      <span className="text-xs text-[var(--vms-ink-muted)]">
                        {folder.document_count} documents · open or drop files
                        here
                      </span>
                    </button>
                    {onFolderSelectionChange ? (
                      <input
                        type="checkbox"
                        aria-label={`Select folder ${folder.name}`}
                        checked={selectedFolderIds.includes(folder.id)}
                        disabled={disabled}
                        onChange={() =>
                          onFolderSelectionChange(
                            selectedFolderIds.includes(folder.id)
                              ? selectedFolderIds.filter(
                                  (id) => id !== folder.id,
                                )
                              : [...selectedFolderIds, folder.id],
                          )
                        }
                      />
                    ) : null}
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {media.isError ? (
            <div className="py-8 text-center text-sm text-[var(--vms-danger)]">
              Could not load Site media.{" "}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void media.refetch()}
              >
                Retry
              </Button>
            </div>
          ) : null}
          {media.isPending ? (
            <p className="py-10 text-center text-sm text-[var(--vms-ink-muted)]">
              Loading Site media…
            </p>
          ) : null}
          {!media.isPending && !media.isError && !rows.length ? (
            <div
              {...dropProps(targetFolder || null)}
              className="grid min-h-56 place-items-center rounded-xl border border-dashed border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] p-6 text-center"
            >
              <div>
                <Archive
                  aria-hidden
                  className="mx-auto size-8 text-[var(--vms-ink-muted)]"
                />
                <p className="mt-3 text-sm font-semibold">No matching media</p>
                <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
                  Upload or drag files here to add them to this Site.
                </p>
              </div>
            </div>
          ) : null}
          {rows.length ? (
            <section>
              <h3 className="mb-2 text-sm font-semibold">
                {kind === "images"
                  ? "Site images"
                  : kind === "documents"
                    ? "Site documents"
                    : "All Site media"}
              </h3>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {rows.map((item) => {
                  const checked =
                    isItemSelected?.(item) ?? selectedIds.includes(item.id);
                  const Icon = fileIcon(item.mime_type);
                  return (
                    <article
                      key={`${item.kind}-${item.id}`}
                      className={`flex min-w-0 flex-col overflow-hidden rounded-xl border transition ${checked ? "border-[var(--vms-active-accent)] ring-1 ring-[var(--vms-active-accent)]" : "border-[var(--vms-line)]"}`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleItem(item)}
                        className="flex min-h-36 items-center justify-center bg-[var(--vms-surface-subtle)] p-3"
                        aria-label={`${checked ? "Deselect" : "Select"} ${item.title}`}
                      >
                        {item.kind === "image" ? (
                          // eslint-disable-next-line @next/next/no-img-element -- private signed media URLs are not configured for next/image
                          <img
                            src={attachmentUrl(item.thumbnail_url) ?? undefined}
                            alt=""
                            className="max-h-32 max-w-full rounded object-contain"
                          />
                        ) : (
                          <Icon
                            aria-hidden
                            className="size-12 text-[var(--vms-active-accent)]"
                          />
                        )}
                      </button>
                      <div className="min-w-0 flex-1 p-3">
                        <div className="flex items-start gap-2">
                          <Icon
                            aria-hidden
                            className="mt-0.5 size-4 shrink-0 text-[var(--vms-ink-muted)]"
                          />
                          <div className="min-w-0 flex-1">
                            <p
                              className="truncate text-sm font-semibold"
                              title={item.title}
                            >
                              {item.title}
                            </p>
                            <p
                              className="mt-1 truncate text-xs text-[var(--vms-ink-muted)]"
                              title={item.original_name}
                            >
                              {item.original_name}
                            </p>
                          </div>
                          {checked ? (
                            <Check
                              aria-label="Selected"
                              className="size-4 shrink-0 text-[var(--vms-active-accent)]"
                            />
                          ) : null}
                        </div>
                        <div className="mt-3 flex items-center justify-between gap-2 text-xs text-[var(--vms-ink-muted)]">
                          <span className="truncate uppercase">
                            {formatName(item.mime_type)}
                          </span>
                          <span>{formatFileSize(item.size_bytes)}</span>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="mt-2 w-full"
                          onClick={() => setPreview(item)}
                        >
                          Preview
                        </Button>
                      </div>
                    </article>
                  );
                })}
              </div>
              <div className="mt-3 flex items-center justify-between text-xs text-[var(--vms-ink-muted)]">
                <span>
                  {media.data?.total ?? rows.length} items · page{" "}
                  {media.data?.page ?? 1} of {media.data?.total_pages ?? 1}
                </span>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((value) => value - 1)}
                  >
                    Previous
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={page >= (media.data?.total_pages ?? 1)}
                    onClick={() => setPage((value) => value + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </section>
          ) : null}
        </div>
      </Modal>
      <Modal
        isOpen={Boolean(preview)}
        onClose={() => setPreview(null)}
        title={preview?.title ?? "File preview"}
        description={
          preview
            ? `${preview.original_name} · ${formatFileSize(preview.size_bytes)}`
            : undefined
        }
        size="xl"
        bodyClassName="min-h-[60vh]"
      >
        {preview ? <Preview media={preview} /> : null}
      </Modal>
    </>
  );
}

function fileIcon(mime: string) {
  const type = mime.toLowerCase();
  if (
    type.includes("spreadsheet") ||
    type.includes("excel") ||
    type.includes("csv")
  )
    return FileSpreadsheet;
  if (type.includes("presentation") || type.includes("powerpoint"))
    return Presentation;
  if (type.startsWith("image/")) return ImageIcon;
  if (type.includes("pdf") || type.includes("word") || type.startsWith("text/"))
    return FileText;
  return File;
}

function formatName(mime: string) {
  const subtype = mime.split("/")[1] ?? "file";
  return subtype.split("+")[0].replaceAll("-", " ");
}

function Preview({ media }: { media: SiteMedia }) {
  const url = attachmentUrl(media.url);
  if (media.mime_type.startsWith("image/") && url)
    return (
      // eslint-disable-next-line @next/next/no-img-element -- private signed media URLs are not configured for next/image
      <img
        src={url}
        alt={media.title}
        className="mx-auto max-h-[65vh] max-w-full object-contain"
      />
    );
  if (
    (media.mime_type === "application/pdf" ||
      media.mime_type.startsWith("text/")) &&
    url
  )
    return (
      <iframe
        title={`Preview ${media.title}`}
        src={url}
        className="h-[65vh] w-full rounded-lg border border-[var(--vms-line)]"
      />
    );
  return (
    <div className="grid min-h-[40vh] place-items-center text-center">
      <div>
        <FileText
          aria-hidden
          className="mx-auto size-12 text-[var(--vms-active-accent)]"
        />
        <p className="mt-3 text-sm">
          Preview is not available for this format.
        </p>
        {url ? (
          <a
            className="mt-3 inline-block text-sm font-medium underline"
            href={url}
            target="_blank"
            rel="noreferrer"
          >
            Open file
          </a>
        ) : null}
      </div>
    </div>
  );
}
