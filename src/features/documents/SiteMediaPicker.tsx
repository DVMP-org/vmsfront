"use client";

import { useDeferredValue, useState } from "react";
import { FileText, Search, Upload } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { FileUploader } from "@/features/files/components/FileUploader";
import { formatFileSize } from "@/features/files/lib";
import type { Attachment } from "@/features/files/types";
import { useSiteMediaFiles, useUploadDocument } from "./queries";

/** Pick or upload a private document file. The caller creates/links the Document record. */
export function SiteMediaPicker({
  siteId,
  placeId,
  onSelect,
  disabled = false,
}: {
  siteId: string;
  placeId?: string | null;
  onSelect: (file: Attachment) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const deferredSearch = useDeferredValue(search.trim());
  const media = useSiteMediaFiles(siteId, placeId, page, deferredSearch, open);
  const upload = useUploadDocument(siteId);

  const select = (file: Attachment) => {
    onSelect(file);
    setOpen(false);
  };

  return (
    <>
      <Button type="button" variant="outline" disabled={disabled} onClick={() => setOpen(true)}>
        <Upload aria-hidden className="mr-2 size-4" /> Choose or upload a document
      </Button>
      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        title="Choose a document file"
        description="Select a private file already in this Site or upload a new one. You can add its title and library details after selecting it."
        size="xl"
        bodyClassName="min-h-0 overflow-y-auto"
        footer={<div className="flex justify-end"><Button type="button" variant="outline" onClick={() => setOpen(false)}>Close</Button></div>}
      >
        <div className="space-y-5">
          <FileUploader
            kind="document"
            multiple={false}
            label="Drop a document here or browse"
            helper="PDF, Word, Excel, PowerPoint, CSV or text. Files remain private."
            buttonLabel="Upload document"
            onUpload={async (file, onProgress) => {
              const attachment = await upload.mutateAsync({ file, onProgress });
              select(attachment);
            }}
          />
          <div className="flex items-center gap-3 text-xs font-semibold uppercase tracking-wide text-[var(--vms-ink-muted)]">
            <span className="h-px flex-1 bg-[var(--vms-line)]" /> or select an existing file <span className="h-px flex-1 bg-[var(--vms-line)]" />
          </div>
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--vms-ink-muted)]" aria-hidden />
            <span className="sr-only">Search existing files</span>
            <input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} maxLength={160} placeholder="Search by filename" className="min-h-10 w-full rounded-md border border-[var(--vms-line)] bg-[var(--vms-surface)] pl-9 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]" />
          </label>
          {media.isPending ? (
            <p role="status" className="py-3 text-sm text-[var(--vms-ink-muted)]">Loading Site files…</p>
          ) : media.isError ? (
            <div className="flex flex-wrap items-center gap-2 py-2 text-sm"><p role="alert" className="text-[var(--vms-danger)]">Could not load existing files.</p><Button type="button" size="sm" variant="outline" onClick={() => void media.refetch()}>Retry</Button></div>
          ) : media.data?.items.length ? (
            <>
              <ul className="divide-y divide-[var(--vms-line)] rounded-lg border border-[var(--vms-line)]">
                {media.data.items.map((file) => <li key={file.id} className="flex min-w-0 items-center gap-3 px-3 py-2.5"><FileText className="size-4 shrink-0 text-[var(--vms-ink-muted)]" aria-hidden /><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{file.original_name}</p><p className="text-xs text-[var(--vms-ink-muted)]">{formatFileSize(file.size_bytes)} · {file.entity_type === "place" ? "Place file" : "Site file"}</p></div><Button type="button" size="sm" variant="outline" disabled={disabled} onClick={() => select(file)}>Select</Button></li>)}
              </ul>
              <div className="flex items-center justify-between text-xs text-[var(--vms-ink-muted)]"><span>{media.data.total} files · page {page} of {media.data.total_pages}</span><div className="flex gap-1"><Button type="button" size="sm" variant="ghost" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</Button><Button type="button" size="sm" variant="ghost" disabled={page >= media.data.total_pages} onClick={() => setPage((value) => value + 1)}>Next</Button></div></div>
            </>
          ) : <p className="rounded-lg border border-dashed border-[var(--vms-line)] px-3 py-5 text-center text-sm text-[var(--vms-ink-muted)]">{deferredSearch ? "No files match that filename." : "No private document files are available yet."}</p>}
        </div>
      </Modal>
    </>
  );
}
