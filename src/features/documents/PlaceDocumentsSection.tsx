"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Download, FileText, ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { attachmentUrl } from "@/features/files/api";
import { formatCalendarDate } from "@/lib/datetime";
import { titleCase } from "@/lib/strings";
import { useUrlQuerySync } from "@/hooks/use-url-query-sync";

import { useAcknowledgeDocument, usePlaceDocuments } from "./queries";

const PAGE_QUERY_CONFIG = {
  place_documents_page: {
    defaultValue: 1,
    deserialize: (value: string | null) => {
      const page = Number(value);
      return Number.isSafeInteger(page) && page > 0 ? page : 1;
    },
  },
};

export function PlaceDocumentsSection({ placeId }: { placeId: string }) {
  const { initializeFromUrl, syncToUrl } = useUrlQuerySync({
    config: PAGE_QUERY_CONFIG,
    skipInitialSync: true,
  });
  const [page, setPage] = useState(() =>
    initializeFromUrl("place_documents_page"),
  );
  useEffect(() => {
    syncToUrl({ place_documents_page: page });
  }, [page, syncToUrl]);
  const query = usePlaceDocuments(placeId, page);
  const acknowledge = useAcknowledgeDocument(placeId);

  if (query.isPending && !query.data) {
    return (
      <div
        role="status"
        className="rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-5 text-sm text-[var(--vms-ink-muted)]"
      >
        Loading your documents…
      </div>
    );
  }
  if (query.isError && !query.data) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-[var(--vms-danger)] bg-[var(--vms-surface)] p-5"
      >
        <p className="text-sm">Documents could not be loaded.</p>
        <Button
          className="mt-3"
          variant="outline"
          onClick={() => void query.refetch()}
        >
          Retry
        </Button>
      </div>
    );
  }
  const documents = query.data?.items ?? [];
  if (!documents.length) {
    return (
      <div className="rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] px-5 py-8 text-center">
        <FileText
          aria-hidden
          className="mx-auto size-6 text-[var(--vms-ink-muted)]"
        />
        <h2 className="mt-3 font-semibold">No documents shared with you</h2>
        <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
          Documents shared with this Place will appear here.
        </p>
      </div>
    );
  }
  return (
    <section aria-label="Documents shared with you" className="space-y-3">
      {query.isError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--vms-warning-accent)] bg-[var(--vms-warning-subtle)] px-4 py-3 text-sm"
        >
          <span>Showing saved documents. The latest refresh failed.</span>
          <Button
            size="sm"
            variant="outline"
            onClick={() => void query.refetch()}
          >
            Retry
          </Button>
        </div>
      ) : null}
      {documents.map((document) => (
        <article
          key={document.id}
          className="rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4 sm:p-5"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[var(--vms-surface-subtle)]">
                <FileText aria-hidden className="size-5" />
              </span>
              <div className="min-w-0">
                <h2 className="break-words font-semibold">{document.title}</h2>
                <p className="mt-1 break-all text-xs text-[var(--vms-ink-muted)]">
                  {document.original_name}
                </p>
                {document.description ? (
                  <p className="mt-2 text-sm text-[var(--vms-ink-muted)]">
                    {document.description}
                  </p>
                ) : null}
                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[var(--vms-ink-muted)]">
                  <span>{titleCase(document.category)}</span>
                  {document.expires_on ? (
                    <span>
                      Expires {formatCalendarDate(document.expires_on)}
                    </span>
                  ) : null}
                  {document.acknowledged ? (
                    <span className="inline-flex items-center gap-1 text-[var(--vms-success)]">
                      <CheckCircle2 aria-hidden className="size-3.5" />{" "}
                      Acknowledged
                    </span>
                  ) : document.requires_acknowledgement ? (
                    <span className="inline-flex items-center gap-1">
                      <ShieldCheck aria-hidden className="size-3.5" />{" "}
                      Acknowledgement required
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2 sm:justify-end">
              <Button asChild variant="outline" className="min-h-11">
                <a
                  href={attachmentUrl(document.url) ?? undefined}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Download aria-hidden className="size-4" /> Open document
                </a>
              </Button>
              {document.requires_acknowledgement && !document.acknowledged ? (
                <Button
                  className="min-h-11"
                  isLoading={
                    acknowledge.isPending &&
                    acknowledge.variables === document.id
                  }
                  disabled={acknowledge.isPending}
                  onClick={() => acknowledge.mutate(document.id)}
                >
                  Acknowledge
                </Button>
              ) : null}
            </div>
          </div>
        </article>
      ))}
      {query.data && query.data.total_pages > 1 ? (
        <div className="flex items-center justify-between border-t border-[var(--vms-line)] pt-3 text-sm">
          <span className="text-[var(--vms-ink-muted)]">
            {query.data.total} documents · page {page} of{" "}
            {query.data.total_pages}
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
              disabled={page >= query.data.total_pages}
              onClick={() => setPage((value) => value + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
