"use client";

import { useEffect, useState } from "react";
import {
  FileText,
  FileSpreadsheet,
  FileType2,
  Presentation,
  File,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { attachmentUrl } from "@/features/files/api";
import { formatDate } from "@/lib/datetime";
import { formatFileSize } from "@/features/files/lib";
import { useUrlQuerySync } from "@/hooks/use-url-query-sync";
import { apiClient } from "@/lib/api-client";
import { useDocumentAcknowledgements } from "./queries";
import { type LibraryDocument } from "./types";
import { PAGE_QUERY_CONFIG } from "./documentPageConfig";

export function DocumentTypeIcon({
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

export function DocumentPreview({ document }: { document: LibraryDocument }) {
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

export function AcknowledgementsPanel({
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
      {acknowledgements.isError && result ? (
        <div className="mt-3">
          <InlineAlert
            tone="warning"
            title="Showing saved acknowledgements"
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => void acknowledgements.refetch()}
              >
                Retry
              </Button>
            }
          >
            The latest refresh failed.
          </InlineAlert>
        </div>
      ) : null}
      {acknowledgements.isPending && !result ? (
        <p role="status" className="mt-3 text-sm text-[var(--vms-ink-muted)]">
          Loading acknowledgements…
        </p>
      ) : acknowledgements.isError && !result ? (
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

export function StateCard({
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
