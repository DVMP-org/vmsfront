"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Download,
  FileText,
  File,
  MoreHorizontal,
  Plus,
  Folder,
  ChevronRight,
  Search,
  Pencil,
  Trash2,
  FolderPlus,
  HardDrive,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { useSiteAccess } from "@/features/context/use-site-access";
import { attachmentUrl } from "@/features/files/api";
import { useAppStore } from "@/store/app-store";
import { formatCalendarDate, formatDate } from "@/lib/datetime";
import { titleCase } from "@/lib/strings";
import { formatFileSize } from "@/features/files/lib";
import { useUrlQuerySync } from "@/hooks/use-url-query-sync";
import { toast } from "sonner";
import { validateFile } from "@/features/files/lib";
import {
  useCreateDocument,
  useDocumentPlaceOptions,
  useSiteDocuments,
  useSiteDocumentFolders,
  useUploadDocument,
  useUpdateDocument,
  useUpdateDocuments,
  useDeleteDocument,
  useDeleteDocuments,
  useUpdateDocumentFolder,
  useDeleteDocumentFolder,
} from "./queries";
import { type DocumentPage, type LibraryDocument } from "./types";
import { DocumentDropTarget } from "./DocumentDropTarget";
import { DocumentEditDialog } from "./DocumentEditDialog";
import { BulkDocumentEditDialog } from "./BulkDocumentEditDialog";
import { BulkDocumentDeleteDialog } from "./BulkDocumentDeleteDialog";
import { PAGE_QUERY_CONFIG } from "./documentPageConfig";
import {
  AcknowledgementsPanel,
  DocumentPreview,
  DocumentTypeIcon,
  StateCard,
} from "./DocumentPanels";
import { NewFolderDialog } from "./NewFolderDialog";
import { AddDocumentDialog } from "./AddDocumentDialog";

export function DocumentsLibrary() {
  const selectedSite = useAppStore((state) => state.selectedSite);
  return (
    <SiteDocumentLibrary
      key={selectedSite?.id}
      siteId={selectedSite?.id}
      siteName={selectedSite?.name}
    />
  );
}

function SiteDocumentLibrary({
  siteId,
  siteName,
}: {
  siteId?: string;
  siteName?: string;
}) {
  const access = useSiteAccess();
  const { initializeFromUrl, syncToUrl } = useUrlQuerySync({
    config: PAGE_QUERY_CONFIG,
    skipInitialSync: true,
  });
  const [page, setPage] = useState(() => initializeFromUrl("documents_page"));
  const [addDocumentOpen, setAddDocumentOpen] = useState(false);
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [librarySearch, setLibrarySearch] = useState("");
  const [acknowledgementDocument, setAcknowledgementDocument] = useState<
    string | null
  >(null);
  const [previewDocument, setPreviewDocument] =
    useState<LibraryDocument | null>(null);
  const [editingDocument, setEditingDocument] =
    useState<LibraryDocument | null>(null);
  const [selectedDocumentIds, setSelectedDocumentIds] = useState<string[]>([]);
  const [bulkEditOpen, setBulkEditOpen] = useState(false);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);

  useEffect(() => {
    const documentId = new URLSearchParams(window.location.search).get(
      "document_id",
    );
    if (documentId) setAcknowledgementDocument(documentId);
  }, []);

  const canRead =
    !access.workspace.isPending && access.allowed("documents.list");
  const canCreate = access.allowed("documents.create");
  const canManage = access.allowed("documents.update");
  const documents = useSiteDocuments(
    siteId,
    page,
    canRead,
    false,
    activeFolderId,
    !activeFolderId,
    librarySearch.trim(),
  );
  const documentPage: DocumentPage = documents.data ?? {
    items: [],
    total: 0,
    page: 1,
    page_size: 50,
    total_pages: 1,
  };
  const visibleDocumentIds = documentPage.items.map((document) => document.id);
  const selectedDocuments = documentPage.items.filter((document) =>
    selectedDocumentIds.includes(document.id),
  );
  const allVisibleSelected =
    visibleDocumentIds.length > 0 &&
    visibleDocumentIds.every((id) => selectedDocumentIds.includes(id));
  const folders = useSiteDocumentFolders(siteId, canRead);
  const places = useDocumentPlaceOptions(canRead ? siteId : undefined);
  const upload = useUploadDocument(siteId ?? "");
  const create = useCreateDocument(siteId ?? "");
  const updateDocument = useUpdateDocument(siteId ?? "");
  const deleteDocument = useDeleteDocument(siteId ?? "");
  const updateDocuments = useUpdateDocuments(siteId ?? "");
  const deleteDocuments = useDeleteDocuments(siteId ?? "");
  const updateFolder = useUpdateDocumentFolder(siteId ?? "");
  const deleteFolder = useDeleteDocumentFolder(siteId ?? "");
  const activeFolder =
    folders.data?.find((folder) => folder.id === activeFolderId) ?? null;
  const visibleFolders = (folders.data ?? []).filter((folder) =>
    activeFolderId
      ? activeFolder?.parent_folder_id
        ? false
        : folder.parent_folder_id === activeFolderId
      : folder.parent_folder_id === null,
  );

  useEffect(() => {
    syncToUrl({ documents_page: page });
  }, [page, syncToUrl]);

  useEffect(() => {
    setSelectedDocumentIds([]);
  }, [activeFolderId, librarySearch, page]);

  async function uploadDroppedFiles(
    files: File[],
    targetFolderId: string | null,
  ) {
    if (!siteId || !canCreate) return;
    for (const file of files) {
      const validation = validateFile(file, "document");
      if (!validation.valid) {
        toast.error(validation.message ?? `Could not upload ${file.name}`);
        continue;
      }
      try {
        const attachment = await upload.mutateAsync({ file });
        await create.mutateAsync({
          file_id: attachment.file_id,
          title: file.name.replace(/\.[^.]+$/, "").slice(0, 255),
          category: "other",
          place_id: null,
          folder_id: targetFolderId,
          is_template: false,
          requires_acknowledgement: false,
        });
      } catch {
        toast.error(`Could not add ${file.name} to the document library.`);
      }
    }
  }

  async function deleteSelectedDocuments() {
    try {
      await deleteDocuments.mutateAsync(
        selectedDocuments.map((document) => document.id),
      );
      setSelectedDocumentIds([]);
      setBulkDeleteOpen(false);
    } catch {
      // The mutation displays the API error and keeps the selection available.
    }
  }

  return (
    <main className="flex min-h-[70dvh] flex-col gap-4 pb-4 text-[var(--vms-ink)] lg:h-[calc(100dvh-11rem)] lg:min-h-0">
      <PageHeader
        eyebrow={siteName ?? "Site"}
        title="Documents"
        description="A shared workspace for Site records, agreements and operational files."
        secondaryActions={
          siteId && canCreate ? (
            <Button variant="outline" onClick={() => setNewFolderOpen(true)}>
              <FolderPlus aria-hidden className="size-4" />
              New folder
            </Button>
          ) : null
        }
        primaryAction={
          siteId && canCreate ? (
            <Button onClick={() => setAddDocumentOpen(true)}>
              <Plus aria-hidden className="size-4" />
              Add or upload
            </Button>
          ) : null
        }
      />

      {!siteId ? (
        <StateCard
          title="Select a Site"
          detail="Choose a Site to view its document library."
        />
      ) : access.workspace.isPending ? (
        <StateCard
          title="Checking Site access"
          detail="Loading your Site permissions."
        />
      ) : !canRead ? (
        <StateCard
          title="Access unavailable"
          detail="Your Site role does not include document library access."
        />
      ) : (
        <>
          {newFolderOpen && canCreate ? (
            <NewFolderDialog
              siteId={siteId}
              activeFolder={activeFolder}
              folders={folders.data ?? []}
              onClose={() => setNewFolderOpen(false)}
            />
          ) : null}
          {canCreate && addDocumentOpen ? (
            <AddDocumentDialog
              siteId={siteId}
              activeFolderId={activeFolderId}
              folders={folders.data ?? []}
              foldersLoading={folders.isPending}
              upload={upload}
              create={create}
              onClose={() => setAddDocumentOpen(false)}
              onCreated={() => setPage(1)}
            />
          ) : null}
          <section
            aria-label="Document library"
            className="flex min-h-0 flex-1 flex-col"
          >
            {documents.isError && documents.data ? (
              <div className="mb-3">
                <InlineAlert
                  tone="warning"
                  title="Showing saved documents"
                  action={
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void documents.refetch()}
                    >
                      Retry
                    </Button>
                  }
                >
                  The latest document refresh failed. Your currently loaded
                  records remain available.
                </InlineAlert>
              </div>
            ) : null}
            {documents.isPending ? (
              <StateCard
                title="Loading documents"
                detail="Fetching the Site library."
              />
            ) : documents.isError && !documents.data ? (
              <StateCard
                title="Could not load documents"
                detail="Try loading the library again."
                action={
                  <Button
                    variant="outline"
                    onClick={() => void documents.refetch()}
                  >
                    Retry
                  </Button>
                }
              />
            ) : (
              <>
                <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[200px_minmax(0,1fr)]">
                  <aside
                    className="max-h-44 overflow-y-auto rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-2 lg:max-h-full"
                    aria-label="Folder navigation"
                  >
                    <p className="px-3 pb-2 pt-1 text-xs font-semibold uppercase tracking-wide text-[var(--vms-ink-muted)]">
                      Workspace
                    </p>
                    <DocumentDropTarget
                      folderId={null}
                      onFiles={uploadDroppedFiles}
                      disabled={
                        !canCreate || upload.isPending || create.isPending
                      }
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActiveFolderId(null);
                          setPage(1);
                        }}
                        className={`flex min-h-10 w-full items-center gap-2 rounded-lg px-3 text-left text-sm font-medium ${!activeFolderId ? "bg-[var(--vms-surface-subtle)] text-[var(--vms-ink)]" : "text-[var(--vms-ink-muted)] hover:bg-[var(--vms-surface-subtle)]"}`}
                      >
                        <HardDrive aria-hidden className="size-4" />
                        All documents
                      </button>
                    </DocumentDropTarget>
                    <p className="px-3 pb-1 pt-5 text-xs font-semibold uppercase tracking-wide text-[var(--vms-ink-muted)]">
                      Folders
                    </p>
                    <nav className="space-y-0.5">
                      {folders.isPending ? (
                        <p className="px-3 py-2 text-xs text-[var(--vms-ink-muted)]">
                          Loading folders…
                        </p>
                      ) : folders.isError ? (
                        <div
                          role="alert"
                          className="px-3 py-2 text-xs text-[var(--vms-danger)]"
                        >
                          Folders could not be loaded.{" "}
                          <button
                            type="button"
                            className="font-semibold underline"
                            onClick={() => void folders.refetch()}
                          >
                            Retry
                          </button>
                        </div>
                      ) : null}
                      {(folders.data ?? [])
                        .filter((folder) => !folder.parent_folder_id)
                        .map((folder) => (
                          <div key={folder.id}>
                            <DocumentDropTarget
                              folderId={folder.id}
                              onFiles={uploadDroppedFiles}
                              disabled={
                                !canCreate ||
                                upload.isPending ||
                                create.isPending
                              }
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveFolderId(folder.id);
                                  setPage(1);
                                }}
                                className={`flex min-h-10 w-full items-center gap-2 rounded-lg px-3 text-left text-sm ${activeFolderId === folder.id ? "bg-[var(--vms-surface-subtle)] font-semibold" : "text-[var(--vms-ink-muted)] hover:bg-[var(--vms-surface-subtle)]"}`}
                              >
                                <Folder
                                  aria-hidden
                                  className="size-4 shrink-0 text-[var(--vms-active-accent)]"
                                />
                                <span className="min-w-0 flex-1 truncate">
                                  {folder.name}
                                </span>
                                <span className="text-xs">
                                  {folder.document_count}
                                </span>
                              </button>
                              {canManage ? (
                                <div className="absolute right-1 top-1 flex">
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    aria-label={`Rename ${folder.name}`}
                                    onClick={() => {
                                      const name = window
                                        .prompt("Folder name", folder.name)
                                        ?.trim();
                                      if (name && name !== folder.name)
                                        updateFolder.mutate({
                                          id: folder.id,
                                          name,
                                        });
                                    }}
                                  >
                                    <Pencil aria-hidden className="size-3.5" />
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    aria-label={`Delete ${folder.name}`}
                                    onClick={() => {
                                      if (
                                        window.confirm(
                                          `Remove ${folder.name}? Its contents will move up one level.`,
                                        )
                                      )
                                        deleteFolder.mutate(folder.id);
                                    }}
                                  >
                                    <Trash2 aria-hidden className="size-3.5" />
                                  </Button>
                                </div>
                              ) : null}
                            </DocumentDropTarget>
                            {(folders.data ?? [])
                              .filter(
                                (child) => child.parent_folder_id === folder.id,
                              )
                              .map((child) => (
                                <DocumentDropTarget
                                  key={child.id}
                                  folderId={child.id}
                                  onFiles={uploadDroppedFiles}
                                  disabled={
                                    !canCreate ||
                                    upload.isPending ||
                                    create.isPending
                                  }
                                >
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveFolderId(child.id);
                                      setPage(1);
                                    }}
                                    className={`ml-5 flex min-h-9 w-[calc(100%-1.25rem)] items-center gap-2 rounded-lg px-3 text-left text-xs ${activeFolderId === child.id ? "bg-[var(--vms-surface-subtle)] font-semibold text-[var(--vms-ink)]" : "text-[var(--vms-ink-muted)] hover:bg-[var(--vms-surface-subtle)]"}`}
                                  >
                                    <Folder
                                      aria-hidden
                                      className="size-3.5 shrink-0"
                                    />
                                    <span className="min-w-0 flex-1 truncate">
                                      {child.name}
                                    </span>
                                    <span>{child.document_count}</span>
                                  </button>
                                  {canManage ? (
                                    <div className="absolute right-1 top-0.5 flex">
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        aria-label={`Rename ${child.name}`}
                                        onClick={() => {
                                          const name = window
                                            .prompt("Folder name", child.name)
                                            ?.trim();
                                          if (name && name !== child.name)
                                            updateFolder.mutate({
                                              id: child.id,
                                              name,
                                            });
                                        }}
                                      >
                                        <Pencil
                                          aria-hidden
                                          className="size-3"
                                        />
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        aria-label={`Delete ${child.name}`}
                                        onClick={() => {
                                          if (
                                            window.confirm(
                                              `Remove ${child.name}? Its contents will move up one level.`,
                                            )
                                          )
                                            deleteFolder.mutate(child.id);
                                        }}
                                      >
                                        <Trash2
                                          aria-hidden
                                          className="size-3"
                                        />
                                      </Button>
                                    </div>
                                  ) : null}
                                </DocumentDropTarget>
                              ))}
                          </div>
                        ))}
                      {!folders.isPending &&
                      !folders.isError &&
                      !folders.data?.length ? (
                        <p className="px-3 py-2 text-xs text-[var(--vms-ink-muted)]">
                          No folders yet
                        </p>
                      ) : null}
                    </nav>
                  </aside>
                  <div className="flex min-h-0 min-w-0 flex-col gap-2">
                    <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] px-3 py-2">
                      <div className="flex min-w-0 items-center gap-1 text-sm">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setActiveFolderId(null);
                            setPage(1);
                          }}
                        >
                          Documents
                        </Button>
                        {activeFolder?.parent_folder_id ? (
                          <>
                            <ChevronRight
                              aria-hidden
                              className="size-4 text-[var(--vms-ink-muted)]"
                            />
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                setActiveFolderId(activeFolder.parent_folder_id)
                              }
                            >
                              {folders.data?.find(
                                (folder) =>
                                  folder.id === activeFolder.parent_folder_id,
                              )?.name ?? "Parent"}
                            </Button>
                          </>
                        ) : null}
                        {activeFolder ? (
                          <>
                            <ChevronRight
                              aria-hidden
                              className="size-4 text-[var(--vms-ink-muted)]"
                            />
                            <span className="truncate font-semibold">
                              {activeFolder.name}
                            </span>
                          </>
                        ) : (
                          <span className="ml-2 text-[var(--vms-ink-muted)]">
                            Root
                          </span>
                        )}
                      </div>
                      <label className="relative block w-full sm:max-w-xs">
                        <Search
                          aria-hidden
                          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--vms-ink-muted)]"
                        />
                        <span className="sr-only">Search documents</span>
                        <input
                          className="min-h-10 w-full rounded-md border border-[var(--vms-line)] bg-[var(--vms-surface)] pl-9 pr-3 text-sm"
                          value={librarySearch}
                          onChange={(event) => {
                            setLibrarySearch(event.target.value);
                            setPage(1);
                          }}
                          placeholder="Search this view"
                        />
                      </label>
                    </div>
                    <DocumentDropTarget
                      folderId={activeFolderId}
                      onFiles={uploadDroppedFiles}
                      className="flex min-h-[55dvh] flex-1 flex-col rounded-xl border border-dashed border-[var(--vms-line)] bg-[var(--vms-surface)] p-2 sm:p-3 lg:min-h-0"
                      disabled={
                        !canCreate || upload.isPending || create.isPending
                      }
                    >
                      <div className="mb-2 flex shrink-0 flex-wrap items-center justify-between gap-2 px-1">
                        <div>
                          <h2 className="font-semibold">
                            {activeFolder?.name ?? "All documents"}
                          </h2>
                          <p className="text-xs text-[var(--vms-ink-muted)]">
                            {visibleFolders.length} folders ·{" "}
                            {documentPage.total} documents
                            {upload.isPending || create.isPending
                              ? " · Uploading…"
                              : ""}
                          </p>
                        </div>
                        {canCreate ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setAddDocumentOpen(true)}
                          >
                            <Plus aria-hidden className="size-4" /> Add document
                          </Button>
                        ) : null}
                      </div>
                      {canManage && documentPage.items.length ? (
                        <div className="mb-2 flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--vms-line)] bg-[var(--vms-surface)] px-3 py-2">
                          <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
                            <input
                              type="checkbox"
                              aria-label="Select all documents on this page"
                              checked={allVisibleSelected}
                              onChange={() =>
                                setSelectedDocumentIds(
                                  allVisibleSelected ? [] : visibleDocumentIds,
                                )
                              }
                            />
                            {allVisibleSelected
                              ? "Deselect this page"
                              : "Select this page"}
                          </label>
                          {selectedDocuments.length ? (
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs text-[var(--vms-ink-muted)]">
                                {selectedDocuments.length} selected
                              </span>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => setBulkEditOpen(true)}
                              >
                                Edit selected
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="destructive-outlined"
                                onClick={() => setBulkDeleteOpen(true)}
                              >
                                Delete selected
                              </Button>
                            </div>
                          ) : (
                            <span className="text-xs text-[var(--vms-ink-muted)]">
                              Select documents to edit or delete them together.
                            </span>
                          )}
                        </div>
                      ) : null}
                      {siteId && editingDocument ? (
                        <DocumentEditDialog
                          key={editingDocument.id}
                          siteId={siteId}
                          document={editingDocument}
                          places={places.data ?? []}
                          folders={folders.data ?? []}
                          isSaving={updateDocument.isPending}
                          onClose={() => setEditingDocument(null)}
                          onSave={(id, body) =>
                            updateDocument.mutateAsync({ id, body })
                          }
                        />
                      ) : null}
                      {bulkEditOpen && selectedDocuments.length ? (
                        <BulkDocumentEditDialog
                          documents={selectedDocuments}
                          places={places.data ?? []}
                          folders={folders.data ?? []}
                          isSaving={updateDocuments.isPending}
                          onClose={() => setBulkEditOpen(false)}
                          onSave={(changes) =>
                            updateDocuments
                              .mutateAsync({
                                document_ids: selectedDocuments.map(
                                  (document) => document.id,
                                ),
                                changes,
                              })
                              .then((result) => {
                                setSelectedDocumentIds([]);
                                return result;
                              })
                          }
                        />
                      ) : null}
                      {bulkDeleteOpen && selectedDocuments.length ? (
                        <BulkDocumentDeleteDialog
                          documents={selectedDocuments}
                          isDeleting={deleteDocuments.isPending}
                          onClose={() => setBulkDeleteOpen(false)}
                          onDelete={() => void deleteSelectedDocuments()}
                        />
                      ) : null}
                      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-lg bg-[var(--vms-surface)] p-1.5 sm:p-2 lg:min-h-[20rem]">
                        {visibleFolders.length || documentPage.items.length ? (
                          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 min-[1680px]:grid-cols-6">
                            {visibleFolders.map((folder) => (
                              <DocumentDropTarget
                                key={folder.id}
                                folderId={folder.id}
                                onFiles={uploadDroppedFiles}
                                disabled={
                                  !canCreate ||
                                  upload.isPending ||
                                  create.isPending
                                }
                                className="group relative rounded-lg border border-[var(--vms-line)] bg-[var(--vms-surface)] p-2 transition-colors hover:border-[var(--vms-focus)] hover:bg-[var(--vms-surface-subtle)]"
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveFolderId(folder.id);
                                    setPage(1);
                                  }}
                                  className="flex min-h-[4.5rem] w-full items-center gap-2 pr-7 text-left"
                                  aria-label={`Open folder ${folder.name}`}
                                >
                                  <span className="grid size-9 shrink-0 place-items-center rounded-md bg-[var(--vms-surface-subtle)] text-[var(--vms-active-accent)]">
                                    <Folder aria-hidden className="size-5" />
                                  </span>
                                  <span className="min-w-0 flex-1">
                                    <span className="block truncate font-semibold">
                                      {folder.name}
                                    </span>
                                    <span className="mt-0.5 block text-[11px] text-[var(--vms-ink-muted)]">
                                      {folder.document_count}{" "}
                                      {folder.document_count === 1
                                        ? "document"
                                        : "documents"}
                                    </span>
                                  </span>
                                </button>
                                {canManage ? (
                                  <details className="absolute right-2 top-2">
                                    <summary
                                      className="grid size-8 cursor-pointer list-none place-items-center rounded-md text-[var(--vms-ink-muted)] hover:bg-[var(--vms-surface-subtle)]"
                                      aria-label={`Actions for ${folder.name}`}
                                    >
                                      <MoreHorizontal
                                        aria-hidden
                                        className="size-4"
                                      />
                                    </summary>
                                    <div className="absolute right-0 z-20 mt-1 w-44 rounded-lg border border-[var(--vms-line)] bg-[var(--vms-surface)] p-1 shadow-lg">
                                      <button
                                        type="button"
                                        className="flex w-full items-center gap-2 rounded px-2 py-2 text-left text-sm hover:bg-[var(--vms-surface-subtle)]"
                                        onClick={(event) => {
                                          event.currentTarget
                                            .closest("details")
                                            ?.removeAttribute("open");
                                          const name = window
                                            .prompt("Folder name", folder.name)
                                            ?.trim();
                                          if (name && name !== folder.name)
                                            updateFolder.mutate({
                                              id: folder.id,
                                              name,
                                            });
                                        }}
                                      >
                                        <Pencil
                                          aria-hidden
                                          className="size-4"
                                        />{" "}
                                        Rename
                                      </button>
                                      <button
                                        type="button"
                                        className="flex w-full items-center gap-2 rounded px-2 py-2 text-left text-sm text-[var(--vms-danger)] hover:bg-[var(--vms-surface-subtle)]"
                                        onClick={(event) => {
                                          event.currentTarget
                                            .closest("details")
                                            ?.removeAttribute("open");
                                          if (
                                            window.confirm(
                                              `Remove ${folder.name}? Its contents will move up one level.`,
                                            )
                                          )
                                            deleteFolder.mutate(folder.id);
                                        }}
                                      >
                                        <Trash2
                                          aria-hidden
                                          className="size-4"
                                        />{" "}
                                        Delete folder
                                      </button>
                                    </div>
                                  </details>
                                ) : null}
                              </DocumentDropTarget>
                            ))}
                            {documentPage.items.map((document) => {
                              const placeName = places.data?.find(
                                (place) => place.id === document.place_id,
                              )?.name;
                              const extension =
                                document.original_name
                                  .split(".")
                                  .pop()
                                  ?.toUpperCase() ?? "FILE";
                              const previewUrl = attachmentUrl(document.url);
                              return (
                                <article
                                  key={document.id}
                                  className={`group relative min-w-0 rounded-lg border bg-[var(--vms-surface)] transition-colors hover:border-[var(--vms-focus)] hover:bg-[var(--vms-surface-subtle)] ${selectedDocumentIds.includes(document.id) ? "border-[var(--vms-focus)] ring-1 ring-[var(--vms-focus)]" : "border-[var(--vms-line)]"}`}
                                >
                                  {canManage ? (
                                    <label className="absolute left-2 top-2 z-10 grid size-9 place-items-center rounded-md bg-[color-mix(in_srgb,var(--vms-surface)_95%,transparent)] text-[var(--vms-ink)] shadow-sm">
                                      <input
                                        type="checkbox"
                                        aria-label={`Select ${document.title}`}
                                        checked={selectedDocumentIds.includes(
                                          document.id,
                                        )}
                                        onChange={(event) =>
                                          setSelectedDocumentIds((current) =>
                                            event.target.checked
                                              ? [...current, document.id]
                                              : current.filter(
                                                  (id) => id !== document.id,
                                                ),
                                          )
                                        }
                                      />
                                    </label>
                                  ) : null}
                                  <button
                                    type="button"
                                    onClick={() => setPreviewDocument(document)}
                                    className={`flex min-h-[6rem] w-full items-start gap-2 p-2.5 pr-9 text-left ${canManage ? "pl-12" : ""}`}
                                    aria-label={`Preview ${document.title}`}
                                  >
                                    <span className="grid size-9 shrink-0 place-items-center rounded-md bg-[var(--vms-surface-subtle)]">
                                      <DocumentTypeIcon
                                        mimeType={document.mime_type}
                                        className="size-5 text-[var(--vms-active-accent)]"
                                      />
                                    </span>
                                    <span className="min-w-0 flex-1">
                                      <span className="block truncate text-[13px] font-semibold leading-5">
                                        {document.title}
                                      </span>
                                      <span className="mt-0.5 block truncate text-[11px] text-[var(--vms-ink-muted)]">
                                        {extension} ·{" "}
                                        {formatFileSize(document.size_bytes)}
                                      </span>
                                      <span className="mt-2 block truncate text-[11px] text-[var(--vms-ink-muted)]">
                                        {placeName ?? "Site-wide"}
                                        {document.linked_record_count > 0
                                          ? ` · ${document.linked_record_count} linked`
                                          : ""}
                                      </span>
                                      <span className="mt-1 block truncate text-[10px] text-[var(--vms-ink-muted)]">
                                        {titleCase(document.category)} ·{" "}
                                        {formatDate(document.updated_at)}
                                      </span>
                                      {document.expires_on ? (
                                        <span className="mt-1 block truncate text-[11px] font-medium text-[var(--vms-ink-muted)]">
                                          Expires{" "}
                                          {formatCalendarDate(
                                            document.expires_on,
                                          )}
                                        </span>
                                      ) : null}
                                      {document.requires_acknowledgement ? (
                                        <span className="mt-1 flex items-center gap-1 text-[10px] font-medium text-[var(--vms-warning)]">
                                          <CheckCircle2
                                            aria-hidden
                                            className="size-3"
                                          />
                                          Acknowledgement required
                                        </span>
                                      ) : null}
                                    </span>
                                  </button>
                                  <details className="absolute right-2 top-2">
                                    <summary
                                      className="grid size-7 cursor-pointer list-none place-items-center rounded-md border border-transparent text-[var(--vms-ink-muted)] hover:border-[var(--vms-line)] hover:bg-[var(--vms-surface)]"
                                      aria-label={`Actions for ${document.title}`}
                                    >
                                      <MoreHorizontal
                                        aria-hidden
                                        className="size-4"
                                      />
                                    </summary>
                                    <div className="absolute right-0 z-20 mt-1 w-52 rounded-lg border border-[var(--vms-line)] bg-[var(--vms-surface)] p-1 shadow-lg">
                                      <button
                                        type="button"
                                        className="flex w-full items-center gap-2 rounded px-2 py-2 text-left text-sm hover:bg-[var(--vms-surface-subtle)]"
                                        onClick={() =>
                                          setPreviewDocument(document)
                                        }
                                      >
                                        <FileText
                                          aria-hidden
                                          className="size-4"
                                        />{" "}
                                        Preview
                                      </button>
                                      <a
                                        href={previewUrl ?? undefined}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="flex items-center gap-2 rounded px-2 py-2 text-sm hover:bg-[var(--vms-surface-subtle)]"
                                      >
                                        <Download
                                          aria-hidden
                                          className="size-4"
                                        />{" "}
                                        Open original
                                      </a>
                                      {document.requires_acknowledgement ? (
                                        <button
                                          type="button"
                                          className="flex w-full items-center gap-2 rounded px-2 py-2 text-left text-sm hover:bg-[var(--vms-surface-subtle)]"
                                          onClick={() =>
                                            setAcknowledgementDocument(
                                              document.id,
                                            )
                                          }
                                        >
                                          <CheckCircle2
                                            aria-hidden
                                            className="size-4"
                                          />{" "}
                                          Acknowledgements (
                                          {document.acknowledgement_count ?? 0})
                                        </button>
                                      ) : null}
                                      {canManage ? (
                                        <>
                                          <button
                                            type="button"
                                            className="flex w-full items-center gap-2 rounded px-2 py-2 text-left text-sm hover:bg-[var(--vms-surface-subtle)]"
                                            onClick={(event) => {
                                              event.currentTarget
                                                .closest("details")
                                                ?.removeAttribute("open");
                                              setEditingDocument(document);
                                            }}
                                          >
                                            <Pencil
                                              aria-hidden
                                              className="size-4"
                                            />{" "}
                                            Edit details
                                          </button>
                                          <button
                                            type="button"
                                            className="flex w-full items-center gap-2 rounded px-2 py-2 text-left text-sm text-[var(--vms-danger)] hover:bg-[var(--vms-surface-subtle)] disabled:cursor-not-allowed disabled:opacity-60"
                                            disabled={
                                              document.linked_record_count >
                                                0 ||
                                              (document.acknowledgement_count ??
                                                0) > 0
                                            }
                                            title={
                                              document.linked_record_count >
                                                0 ||
                                              (document.acknowledgement_count ??
                                                0) > 0
                                                ? "Assigned documents or documents with acknowledgement history cannot be deleted."
                                                : undefined
                                            }
                                            onClick={() => {
                                              if (
                                                window.confirm(
                                                  `Delete ${document.title}?`,
                                                )
                                              )
                                                deleteDocument.mutate(
                                                  document.id,
                                                );
                                            }}
                                          >
                                            <Trash2
                                              aria-hidden
                                              className="size-4"
                                            />{" "}
                                            {document.linked_record_count > 0 ||
                                            (document.acknowledgement_count ??
                                              0) > 0
                                              ? "In use"
                                              : "Delete"}
                                          </button>
                                        </>
                                      ) : null}
                                    </div>
                                  </details>
                                </article>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="grid min-h-64 place-items-center rounded-lg border border-dashed border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] p-8 text-center">
                            <div className="max-w-md">
                              <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-[var(--vms-surface)] text-[var(--vms-active-accent)]">
                                <FileText aria-hidden className="size-7" />
                              </span>
                              <h3 className="mt-4 font-semibold">
                                {librarySearch
                                  ? "No matching documents"
                                  : activeFolder
                                    ? `${activeFolder.name} is empty`
                                    : "Drop files to add them to your library"}
                              </h3>
                              <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
                                {librarySearch
                                  ? "Try another search, or clear the search field."
                                  : "Drop documents anywhere in this space, or use Add document to upload a file with details."}
                              </p>
                              {canCreate ? (
                                <Button
                                  type="button"
                                  className="mt-4"
                                  variant="outline"
                                  onClick={() => setAddDocumentOpen(true)}
                                >
                                  <Plus aria-hidden className="size-4" /> Add
                                  document
                                </Button>
                              ) : null}
                            </div>
                          </div>
                        )}
                      </div>
                    </DocumentDropTarget>
                    {acknowledgementDocument ? (
                      <AcknowledgementsPanel
                        key={acknowledgementDocument}
                        siteId={siteId}
                        documentId={acknowledgementDocument}
                        onClose={() => setAcknowledgementDocument(null)}
                      />
                    ) : null}
                    <Modal
                      isOpen={previewDocument !== null}
                      onClose={() => setPreviewDocument(null)}
                      title={previewDocument?.title ?? "Document preview"}
                      description={
                        previewDocument
                          ? `${previewDocument.original_name} · ${formatFileSize(previewDocument.size_bytes)}`
                          : undefined
                      }
                      size="xl"
                      bodyClassName="flex min-h-[50vh] flex-col"
                    >
                      {previewDocument ? (
                        <DocumentPreview
                          key={previewDocument.id}
                          document={previewDocument}
                        />
                      ) : null}
                    </Modal>
                    <div className="flex items-center justify-between gap-3 border-t border-[var(--vms-line)] pt-3 text-sm">
                      <span className="text-[var(--vms-ink-muted)]">
                        {documentPage.total} documents · page {page} of{" "}
                        {Math.max(1, documentPage.total_pages)}
                      </span>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={page <= 1}
                          onClick={() => setPage((value) => value - 1)}
                        >
                          Previous
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={page >= documentPage.total_pages}
                          onClick={() => setPage((value) => value + 1)}
                        >
                          Next
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}
          </section>
        </>
      )}
    </main>
  );
}
