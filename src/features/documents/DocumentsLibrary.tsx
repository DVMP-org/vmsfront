"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  CheckCircle2,
  Download,
  FileText,
  FileSpreadsheet,
  FileType2,
  Presentation,
  File,
  MoreHorizontal,
  Plus,
  X,
  Folder,
  ChevronRight,
  Search,
  Pencil,
  Trash2,
  FolderPlus,
  HardDrive,
} from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { useSiteAccess } from "@/features/context/use-site-access";
import { FileUploader } from "@/features/files/components/FileUploader";
import { attachmentUrl } from "@/features/files/api";
import type { Attachment } from "@/features/files/types";
import { useAppStore } from "@/store/app-store";
import { formatCalendarDate, formatDate } from "@/lib/datetime";
import { titleCase } from "@/lib/strings";
import { formatFileSize } from "@/features/files/lib";
import { useUrlQuerySync } from "@/hooks/use-url-query-sync";
import { apiClient } from "@/lib/api-client";
import { toast } from "sonner";
import { validateFile } from "@/features/files/lib";

import {
  useCreateDocument,
  useCreateDocumentFolder,
  useDocumentAcknowledgements,
  useDocumentPlaceOptions,
  useDocumentTemplates,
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
import {
  DOCUMENT_CATEGORIES,
  type DocumentCategory,
  type DocumentPage,
  type LibraryDocument,
} from "./types";
import { DocumentDropTarget } from "./DocumentDropTarget";
import { DocumentEditDialog } from "./DocumentEditDialog";
import { BulkDocumentEditDialog } from "./BulkDocumentEditDialog";
import { BulkDocumentDeleteDialog } from "./BulkDocumentDeleteDialog";
import {
  DocumentFormField as Field,
  documentControlClass as controlClass,
} from "./DocumentFormField";

const PAGE_QUERY_CONFIG = {
  documents_page: {
    defaultValue: 1,
    deserialize: (value: string | null) => {
      const page = Number(value);
      return Number.isSafeInteger(page) && page > 0 ? page : 1;
    },
  },
  document_acknowledgements_page: {
    defaultValue: 1,
    deserialize: (value: string | null) => {
      const page = Number(value);
      return Number.isSafeInteger(page) && page > 0 ? page : 1;
    },
  },
};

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
  const [uploaded, setUploaded] = useState<Attachment | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<DocumentCategory>("other");
  const [placeId, setPlaceId] = useState("");
  const [folderId, setFolderId] = useState("");
  const [folderName, setFolderName] = useState("");
  const [expiresOn, setExpiresOn] = useState("");
  const [requiresAcknowledgement, setRequiresAcknowledgement] = useState(false);
  const [isTemplate, setIsTemplate] = useState(false);
  const [templateId, setTemplateId] = useState("");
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
    page,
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
  const templates = useDocumentTemplates(
    siteId,
    canRead && canCreate && addDocumentOpen && !isTemplate,
  );
  const places = useDocumentPlaceOptions(canRead ? siteId : undefined);
  const upload = useUploadDocument(siteId ?? "");
  const create = useCreateDocument(siteId ?? "");
  const createFolder = useCreateDocumentFolder(siteId ?? "");
  const updateDocument = useUpdateDocument(siteId ?? "");
  const deleteDocument = useDeleteDocument(siteId ?? "");
  const updateDocuments = useUpdateDocuments(siteId ?? "");
  const deleteDocuments = useDeleteDocuments(siteId ?? "");
  const updateFolder = useUpdateDocumentFolder(siteId ?? "");
  const deleteFolder = useDeleteDocumentFolder(siteId ?? "");
  const folderList = Array.isArray(folders.data) ? folders.data : [];
  const activeFolder =
    folderList.find((folder) => folder.id === activeFolderId) ?? null;
  const visibleFolders = folderList.filter((folder) =>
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

  async function uploadFile(file: File, onProgress: (percent: number) => void) {
    if (!siteId) return;
    const attachment = await upload.mutateAsync({ file, onProgress });
    setUploaded(attachment);
    setTitle(file.name.replace(/\.[^.]+$/, ""));
  }

  function openAcknowledgements(documentId: string) {
    if (acknowledgementDocument && acknowledgementDocument !== documentId) {
      syncToUrl({ document_acknowledgements_page: 1 });
    }
    setAcknowledgementDocument(documentId);
  }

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

  function resetDocumentDraft() {
    setAddDocumentOpen(false);
    setUploaded(null);
    setTitle("");
    setDescription("");
    setCategory("other");
    setPlaceId("");
    setFolderId("");
    setExpiresOn("");
    setRequiresAcknowledgement(false);
    setIsTemplate(false);
    setTemplateId("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!siteId || !uploaded || !title.trim()) return;
    await create.mutateAsync({
      file_id: uploaded.file_id,
      title: title.trim(),
      description: description.trim() || null,
      category,
      place_id: isTemplate ? null : placeId || null,
      folder_id: isTemplate
        ? null
        : folderId === "root"
          ? null
          : folderId || activeFolderId || null,
      template_document_id: isTemplate ? null : templateId || null,
      is_template: isTemplate,
      requires_acknowledgement: isTemplate ? false : requiresAcknowledgement,
      expires_on: isTemplate ? null : expiresOn || null,
    });
    setPage(1);
    resetDocumentDraft();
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
            <Modal
              isOpen={newFolderOpen}
              onClose={() => setNewFolderOpen(false)}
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
                    onClick={() => setNewFolderOpen(false)}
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
                      parent_folder_id: activeFolderId,
                    },
                    {
                      onSuccess: () => {
                        setFolderName("");
                        setNewFolderOpen(false);
                      },
                    },
                  );
                }}
              >
                <div className="rounded-lg bg-[var(--vms-surface-subtle)] px-3 py-2 text-sm text-[var(--vms-ink-muted)]">
                  Location:{" "}
                  {activeFolder
                    ? `${activeFolder.parent_folder_id ? `${folderList.find((folder) => folder.id === activeFolder.parent_folder_id)?.name} / ` : ""}${activeFolder.name}`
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
          ) : null}
          {canCreate && addDocumentOpen ? (
            <Modal
              isOpen={addDocumentOpen}
              onClose={resetDocumentDraft}
              title={uploaded ? "Document details" : "Add a document"}
              description={
                uploaded
                  ? "Choose how this file is named, filed and tracked."
                  : "Add a private file to this Site’s document library."
              }
              size="lg"
              bodyClassName="min-h-0 p-4 sm:p-5"
              footer={
                <div className="flex items-center justify-between gap-3">
                  <p className="hidden text-xs text-[var(--vms-ink-muted)] sm:block">
                    {uploaded
                      ? "Changes are saved to the document library."
                      : "Files remain private to this Site."}
                  </p>
                  <div className="ml-auto flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={create.isPending}
                      onClick={resetDocumentDraft}
                    >
                      Cancel
                    </Button>
                    {uploaded ? (
                      <Button
                        type="submit"
                        form="site-document-create-form"
                        isLoading={create.isPending}
                        disabled={!title.trim()}
                      >
                        Add to library
                      </Button>
                    ) : null}
                  </div>
                </div>
              }
            >
              {!uploaded ? (
                <div className="space-y-3">
                  <div className="rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] p-3 sm:p-4">
                    <FileUploader
                      kind="document"
                      multiple={false}
                      label="Drop a document here or browse"
                      helper="PDF, Word, Excel, PowerPoint, CSV or text. Files are stored privately."
                      buttonLabel="Browse documents"
                      onUpload={uploadFile}
                    />
                  </div>
                  <p className="text-center text-xs text-[var(--vms-ink-muted)]">
                    After upload, set the document title, category and library
                    location.
                  </p>
                </div>
              ) : (
                <form
                  id="site-document-create-form"
                  onSubmit={submit}
                  className="grid gap-3 lg:grid-cols-2"
                >
                  <div className="lg:col-span-2 flex items-center justify-between gap-3 rounded-lg border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] p-2.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <FileText
                        aria-hidden
                        className="size-5 shrink-0 text-[var(--vms-ink-muted)]"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {uploaded.original_name}
                        </p>
                        <p className="text-xs text-[var(--vms-ink-muted)]">
                          {formatFileSize(uploaded.size_bytes)}
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label="Remove selected file"
                      onClick={() => setUploaded(null)}
                    >
                      <X aria-hidden className="size-4" />
                    </Button>
                  </div>
                  <div className="lg:col-span-2 border-b border-[var(--vms-line)] pb-1 pt-1">
                    <h3 className="text-sm font-semibold">Document details</h3>
                    <p className="text-xs text-[var(--vms-ink-muted)]">
                      Set a recognizable title and classification.
                    </p>
                  </div>
                  <Field label="Title">
                    <input
                      autoFocus
                      className={controlClass}
                      value={title}
                      onChange={(event) => setTitle(event.target.value)}
                      maxLength={255}
                      required
                    />
                  </Field>
                  <Field label="Category">
                    <select
                      className={controlClass}
                      value={category}
                      onChange={(event) =>
                        setCategory(event.target.value as DocumentCategory)
                      }
                    >
                      {DOCUMENT_CATEGORIES.map((item) => (
                        <option key={item} value={item}>
                          {titleCase(item)}
                        </option>
                      ))}
                    </select>
                  </Field>
                  {!isTemplate ? (
                    <Field label="Based on template">
                      <select
                        className={controlClass}
                        value={templateId}
                        disabled={
                          templates.isPending ||
                          templates.isError ||
                          !templates.data?.length
                        }
                        onChange={(event) => setTemplateId(event.target.value)}
                      >
                        <option value="">
                          {templates.isPending
                            ? "Loading templates…"
                            : templates.isError
                              ? "Templates unavailable"
                              : "No template"}
                        </option>
                        {templates.data?.map((template) => (
                          <option key={template.id} value={template.id}>
                            {template.title}
                          </option>
                        ))}
                      </select>
                    </Field>
                  ) : null}
                  {!isTemplate && templates.isError ? (
                    <div className="flex items-center gap-2">
                      <span
                        role="alert"
                        className="text-sm text-[var(--vms-danger)]"
                      >
                        Could not load templates.
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => void templates.refetch()}
                      >
                        Retry templates
                      </Button>
                    </div>
                  ) : null}
                  <div className="lg:col-span-2 border-b border-[var(--vms-line)] pb-1 pt-1">
                    <h3 className="text-sm font-semibold">Library location</h3>
                    <p className="text-xs text-[var(--vms-ink-muted)]">
                      Place this file at the Site root or inside a folder.
                    </p>
                  </div>
                  <Field label="Place">
                    <select
                      className={controlClass}
                      value={isTemplate ? "" : placeId}
                      disabled={isTemplate || uploaded.entity_type === "place"}
                      onChange={(event) => setPlaceId(event.target.value)}
                    >
                      <option value="">Site-wide document</option>
                      {(places.data ?? []).map((place) => (
                        <option key={place.id} value={place.id}>
                          {place.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Folder">
                    <select
                      className={controlClass}
                      value={
                        isTemplate
                          ? "root"
                          : folderId || activeFolderId || "root"
                      }
                      disabled={isTemplate || folders.isPending}
                      onChange={(event) => setFolderId(event.target.value)}
                    >
                      <option value="root">Root (no folder)</option>
                      {folderList.map((folder) => (
                        <option key={folder.id} value={folder.id}>
                          {folder.parent_folder_id
                            ? `${folderList.find((parent) => parent.id === folder.parent_folder_id)?.name ?? ""} / `
                            : ""}
                          {folder.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <div className="lg:col-span-2 border-b border-[var(--vms-line)] pb-1 pt-1">
                    <h3 className="text-sm font-semibold">
                      Tracking and notes
                    </h3>
                    <p className="text-xs text-[var(--vms-ink-muted)]">
                      Add optional expiry, description and acknowledgement
                      settings.
                    </p>
                  </div>
                  <Field label="Expiry date">
                    <input
                      type="date"
                      className={controlClass}
                      value={expiresOn}
                      disabled={isTemplate}
                      onChange={(event) => setExpiresOn(event.target.value)}
                    />
                  </Field>
                  <Field label="Description">
                    <textarea
                      className={`${controlClass} min-h-20 resize-y`}
                      value={description}
                      onChange={(event) => setDescription(event.target.value)}
                      maxLength={10000}
                    />
                  </Field>
                  <div className="flex flex-col gap-3 self-end pb-2">
                    <label className="flex min-h-11 items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={isTemplate}
                        onChange={(event) => {
                          setIsTemplate(event.target.checked);
                          if (event.target.checked)
                            setRequiresAcknowledgement(false);
                        }}
                      />
                      Save as a reusable template
                    </label>
                    <label className="flex min-h-11 items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={requiresAcknowledgement}
                        disabled={isTemplate}
                        onChange={(event) =>
                          setRequiresAcknowledgement(event.target.checked)
                        }
                      />
                      Require Place members to acknowledge
                    </label>
                  </div>
                </form>
              )}
            </Modal>
          ) : null}

          <section
            aria-label="Document library"
            className="flex min-h-0 flex-1 flex-col"
          >
            {documents.isPending ? (
              <StateCard
                title="Loading documents"
                detail="Fetching the Site library."
              />
            ) : documents.isError ? (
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
                      {folderList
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
                            {folderList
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
                      {!folderList.length ? (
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
                              {folderList.find(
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
                          folders={folderList}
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
                          folders={folderList}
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
                                        <span className="mt-1 block truncate text-[10px] text-[var(--vms-ink-muted)]">
                                          Expires {formatCalendarDate(document.expires_on)}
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
                                            openAcknowledgements(document.id)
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
                                              document.linked_record_count > 0 ||
                                              (document.acknowledgement_count ?? 0) >
                                                0
                                            }
                                            title={
                                              document.linked_record_count > 0 ||
                                              (document.acknowledgement_count ?? 0) >
                                                0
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
                                            (document.acknowledgement_count ?? 0) >
                                              0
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

function DocumentTypeIcon({
  mimeType,
  className,
}: {
  mimeType: string;
  className?: string;
}) {
  if (
    mimeType.includes("spreadsheet") ||
    mimeType.includes("excel") ||
    mimeType === "text/csv"
  ) {
    return <FileSpreadsheet aria-hidden className={className} />;
  }
  if (mimeType.includes("presentation") || mimeType.includes("powerpoint")) {
    return <Presentation aria-hidden className={className} />;
  }
  if (mimeType.includes("word") || mimeType.includes("document")) {
    return <FileType2 aria-hidden className={className} />;
  }
  if (mimeType === "application/pdf") {
    return <FileText aria-hidden className={className} />;
  }
  return <File aria-hidden className={className} />;
}

function DocumentPreview({ document }: { document: LibraryDocument }) {
  const url = attachmentUrl(document.url);
  const isImage = document.mime_type.startsWith("image/");
  const isPdf = document.mime_type === "application/pdf";
  const isText =
    document.mime_type === "text/plain" || document.mime_type === "text/csv";
  const canPreview = isImage || isPdf || isText;
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(canPreview);

  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;
    if (!canPreview) {
      setPreviewLoading(false);
      return;
    }
    setPreviewLoading(true);
    setPreviewError(false);
    void apiClient
      .get<Blob>(document.url, { responseType: "blob" })
      .then((response) => {
        objectUrl = URL.createObjectURL(
          new Blob([response], { type: document.mime_type }),
        );
        if (cancelled) URL.revokeObjectURL(objectUrl);
        else setPreviewUrl(objectUrl);
      })
      .catch(() => {
        if (!cancelled) setPreviewError(true);
      })
      .finally(() => {
        if (!cancelled) setPreviewLoading(false);
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [canPreview, document.id, document.mime_type, document.url]);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] px-3 py-2 text-sm">
        <span className="min-w-0 truncate text-[var(--vms-ink-muted)]">
          {document.original_name} · {formatFileSize(document.size_bytes)}
        </span>
        {url ? (
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="shrink-0 font-medium text-[var(--vms-active-accent)] underline"
          >
            Open original
          </a>
        ) : null}
      </div>
      {previewLoading ? (
        <div
          className="grid min-h-[45vh] place-items-center rounded-lg border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] text-sm text-[var(--vms-ink-muted)]"
          role="status"
        >
          Loading preview…
        </div>
      ) : previewUrl && !previewError ? (
        isImage ? (
          <div className="grid min-h-0 flex-1 place-items-center overflow-auto rounded-lg bg-[var(--vms-surface-subtle)] p-4">
            {/* Private files are served through the authenticated attachment URL. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt={document.title}
              className="max-h-[65vh] max-w-full object-contain"
            />
          </div>
        ) : (
          <iframe
            src={previewUrl}
            title={`Preview of ${document.title}`}
            sandbox={isPdf ? undefined : ""}
            className="min-h-[55vh] flex-1 rounded-lg border border-[var(--vms-line)] bg-white"
          />
        )
      ) : (
        <div className="grid min-h-[45vh] place-items-center rounded-lg border border-dashed border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] p-8 text-center">
          <div className="max-w-md">
            <DocumentTypeIcon
              mimeType={document.mime_type}
              className="mx-auto size-12 text-[var(--vms-active-accent)]"
            />
            <h3 className="mt-4 font-semibold">Preview unavailable</h3>
            <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
              This file type cannot be displayed in the browser. Open the
              original file to view it.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

function AcknowledgementsPanel({
  siteId,
  documentId,
  onClose,
}: {
  siteId: string;
  documentId: string;
  onClose: () => void;
}) {
  const { initializeFromUrl, syncToUrl } = useUrlQuerySync({
    config: PAGE_QUERY_CONFIG,
    skipInitialSync: true,
  });
  const [page, setPage] = useState(() =>
    initializeFromUrl("document_acknowledgements_page"),
  );
  useEffect(() => {
    syncToUrl({ document_acknowledgements_page: page });
  }, [page, syncToUrl]);
  const acknowledgements = useDocumentAcknowledgements(
    siteId,
    documentId,
    page,
  );
  const result = acknowledgements.data;

  return (
    <section
      className="rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4"
      aria-label="Document acknowledgements"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold">Acknowledgements</h2>
        <Button variant="ghost" size="sm" onClick={onClose}>
          Close
        </Button>
      </div>
      {acknowledgements.isPending ? (
        <p role="status" className="mt-3 text-sm text-[var(--vms-ink-muted)]">
          Loading acknowledgements…
        </p>
      ) : acknowledgements.isError ? (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <p role="alert" className="text-[var(--vms-danger)]">
            Could not load acknowledgements.
          </p>
          {page > 1 ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(page - 1)}
            >
              Previous
            </Button>
          ) : null}
          <Button
            variant="outline"
            size="sm"
            onClick={() => void acknowledgements.refetch()}
          >
            Retry
          </Button>
        </div>
      ) : result ? (
        <>
          {result.items.length ? (
            <ul className="mt-3 divide-y divide-[var(--vms-line)]">
              {result.items.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap justify-between gap-2 py-3 text-sm"
                >
                  <span>{item.party_name}</span>
                  <time
                    dateTime={item.acknowledged_at}
                    className="text-[var(--vms-ink-muted)]"
                  >
                    {formatDate(item.acknowledged_at)}
                  </time>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-[var(--vms-ink-muted)]">
              {result.total
                ? "No acknowledgements on this page."
                : "No acknowledgements yet."}
            </p>
          )}
          {page > 1 || result.total_pages > 1 ? (
            <nav
              aria-label="Acknowledgement pages"
              className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--vms-line)] pt-3 text-sm"
            >
              <span className="text-[var(--vms-ink-muted)]">
                {result.total} acknowledgements · page {page} of{" "}
                {Math.max(page, result.total_pages)}
              </span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page <= 1}
                  onClick={() => setPage(page - 1)}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page >= result.total_pages}
                  onClick={() => setPage(page + 1)}
                >
                  Next
                </Button>
              </div>
            </nav>
          ) : null}
        </>
      ) : null}
    </section>
  );
}

function StateCard({
  title,
  detail,
  action,
}: {
  title: string;
  detail: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] px-5 py-8 text-center">
      <FileText
        aria-hidden
        className="mx-auto size-6 text-[var(--vms-ink-muted)]"
      />
      <h2 className="mt-3 font-semibold">{title}</h2>
      <p className="mx-auto mt-1 max-w-xl text-sm text-[var(--vms-ink-muted)]">
        {detail}
      </p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
