"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Download, FileText, ShieldCheck } from "lucide-react";
import { useSearchParams } from "next/navigation";

import { Button } from "@/components/ui/Button";
import { attachmentUrl } from "@/features/files/api";
import { formatFileSize } from "@/features/files/lib";
import { parseApiError } from "@/lib/error-utils";
import { contractorsApi } from "../api";

export function ContractorDocuments() {
  const token = useSearchParams().get("token") ?? "";
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["public-contractor-documents", token],
    queryFn: () => contractorsApi.publicDocuments(token),
    enabled: token.length >= 32,
    retry: false,
  });
  const acknowledge = useMutation({
    mutationFn: (documentId: string) =>
      contractorsApi.acknowledgeDocument(token, documentId),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: ["public-contractor-documents", token],
      }),
  });

  if (token.length < 32)
    return (
      <State
        title="This document link is incomplete"
        detail="Use the full review link from your contractor invitation email."
      />
    );
  if (query.isPending)
    return (
      <State
        title="Loading your documents"
        detail="Checking the secure contractor link."
      />
    );
  if (query.isError || !query.data)
    return (
      <State
        title="This link is unavailable"
        detail={
          parseApiError(query.error).message ||
          "It may have expired or been revoked. Contact the Site team for a new link."
        }
      />
    );

  const payload = query.data;
  const pendingAcknowledgements = payload.documents.filter(
    (document) =>
      document.requires_acknowledgement && !document.acknowledged_at,
  ).length;

  return (
    <main className="min-h-dvh bg-[var(--vms-app-bg)] px-4 py-8 text-[var(--vms-ink)] sm:px-6">
      <div className="mx-auto max-w-3xl space-y-5">
        <header className="rounded-2xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-5 sm:p-7">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--vms-surface-subtle)]">
              <ShieldCheck className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--vms-ink-muted)]">
                Contractor documents · {payload.site_name}
              </p>
              <h1 className="mt-1 text-xl font-semibold tracking-tight">
                Hello, {payload.contractor_name}
              </h1>
              <p className="mt-2 text-sm text-[var(--vms-ink-muted)]">
                Review the documents shared for your Site visit.
                Acknowledgements are recorded securely against your contractor
                access.
              </p>
            </div>
          </div>
          {pendingAcknowledgements ? (
            <p className="mt-5 rounded-lg border border-[color-mix(in_srgb,var(--vms-warning)_30%,transparent)] bg-[var(--vms-warning-subtle)] p-3 text-sm">
              {pendingAcknowledgements} document
              {pendingAcknowledgements === 1 ? "" : "s"} need your
              acknowledgement.
            </p>
          ) : null}
        </header>

        {payload.documents.length ? (
          payload.documents.map((document) => {
            const acknowledged = Boolean(document.acknowledged_at);
            return (
              <article
                key={document.id}
                className="flex flex-col gap-4 rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4 sm:flex-row sm:items-center sm:p-5"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[var(--vms-surface-subtle)]">
                  <FileText className="size-5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="break-words font-semibold">
                    {document.title}
                  </h2>
                  <p className="mt-1 break-all text-xs text-[var(--vms-ink-muted)]">
                    {document.original_name} ·{" "}
                    {formatFileSize(document.size_bytes)}
                  </p>
                  <p className="mt-2 text-xs text-[var(--vms-ink-muted)]">
                    {document.requires_acknowledgement
                      ? acknowledged
                        ? "Acknowledged"
                        : "Acknowledgement required"
                      : "No acknowledgement required"}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <a
                    href={attachmentUrl(document.url) ?? undefined}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-[var(--vms-line)] px-3 text-sm font-medium hover:bg-[var(--vms-surface-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                  >
                    <Download className="size-4" aria-hidden /> Open
                  </a>
                  {document.requires_acknowledgement ? (
                    <Button
                      disabled={acknowledged || acknowledge.isPending}
                      isLoading={
                        acknowledge.isPending &&
                        acknowledge.variables === document.id
                      }
                      onClick={() => acknowledge.mutate(document.id)}
                    >
                      <CheckCircle2 className="mr-1.5 size-4" aria-hidden />
                      {acknowledged ? "Acknowledged" : "I acknowledge"}
                    </Button>
                  ) : null}
                </div>
              </article>
            );
          })
        ) : (
          <State
            title="No documents to review"
            detail="The Site team has not assigned any documents to this contractor link."
          />
        )}
        {acknowledge.isError ? (
          <p role="alert" className="text-sm text-[var(--vms-danger)]">
            {parseApiError(acknowledge.error).message}
          </p>
        ) : null}
        <p className="text-center text-xs text-[var(--vms-ink-muted)]">
          This private link is tied to your contractor invitation. Contact the
          Site team if you need help.
        </p>
      </div>
    </main>
  );
}

function State({ title, detail }: { title: string; detail: string }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-[var(--vms-app-bg)] px-5 text-[var(--vms-ink)]">
      <section className="w-full max-w-md rounded-2xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-6 text-center">
        <ShieldCheck
          className="mx-auto size-8 text-[var(--vms-ink-muted)]"
          aria-hidden
        />
        <h1 className="mt-4 font-semibold">{title}</h1>
        <p className="mt-2 text-sm text-[var(--vms-ink-muted)]">{detail}</p>
      </section>
    </main>
  );
}
