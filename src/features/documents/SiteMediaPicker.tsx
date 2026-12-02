"use client";

import { useDeferredValue, useState } from "react";
import { FileText, Search } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { formatFileSize } from "@/features/files/lib";
import type { Attachment } from "@/features/files/types";
import { useSiteMediaFiles } from "./queries";

/** Choose a previously uploaded private Site or Place document file. */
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
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const deferredSearch = useDeferredValue(search.trim());
  const media = useSiteMediaFiles(siteId, placeId, page, deferredSearch);

  return (
    <section className="space-y-3 rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4" aria-label="Choose an existing file">
      <div>
        <h3 className="text-sm font-semibold">Choose from existing files</h3>
        <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">Private document files already attached to this Site or its Places.</p>
      </div>
      <label className="relative block">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--vms-ink-muted)]" aria-hidden />
        <span className="sr-only">Search existing files</span>
        <input
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
          maxLength={160}
          placeholder="Search by filename"
          className="min-h-10 w-full rounded-md border border-[var(--vms-line)] bg-[var(--vms-surface)] pl-9 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
        />
      </label>
      {media.isPending ? (
        <p role="status" className="py-3 text-sm text-[var(--vms-ink-muted)]">Loading Site files…</p>
      ) : media.isError ? (
        <div className="flex flex-wrap items-center gap-2 py-2 text-sm">
          <p role="alert" className="text-[var(--vms-danger)]">Could not load existing files.</p>
          <Button type="button" size="sm" variant="outline" onClick={() => void media.refetch()}>Retry</Button>
        </div>
      ) : media.data?.items.length ? (
        <>
          <ul className="divide-y divide-[var(--vms-line)] rounded-lg border border-[var(--vms-line)]">
            {media.data.items.map((file) => (
              <li key={file.id} className="flex min-w-0 items-center gap-3 px-3 py-2.5">
                <FileText className="size-4 shrink-0 text-[var(--vms-ink-muted)]" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{file.original_name}</p>
                  <p className="text-xs text-[var(--vms-ink-muted)]">
                    {formatFileSize(file.size_bytes)} · {file.entity_type === "place" ? "Place file" : "Site file"}
                  </p>
                </div>
                <Button type="button" size="sm" variant="outline" disabled={disabled} onClick={() => onSelect(file)}>Select</Button>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between text-xs text-[var(--vms-ink-muted)]">
            <span>{media.data.total} files · page {page} of {media.data.total_pages}</span>
            <div className="flex gap-1">
              <Button type="button" size="sm" variant="ghost" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</Button>
              <Button type="button" size="sm" variant="ghost" disabled={page >= media.data.total_pages} onClick={() => setPage((value) => value + 1)}>Next</Button>
            </div>
          </div>
        </>
      ) : (
        <p className="rounded-lg border border-dashed border-[var(--vms-line)] px-3 py-5 text-center text-sm text-[var(--vms-ink-muted)]">
          {deferredSearch ? "No files match that filename." : "No private document files are available yet."}
        </p>
      )}
    </section>
  );
}
