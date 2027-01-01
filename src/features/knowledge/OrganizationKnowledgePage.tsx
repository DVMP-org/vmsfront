"use client";

import { useState } from "react";
import { BookOpen, RotateCcw, Upload } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { useAdminProfile } from "@/hooks/use-admin-profile";
import { hasAdminPermission } from "@/lib/permissions";
import { formatDate } from "@/lib/datetime";
import { parseApiError } from "@/lib/error-utils";
import { humanize } from "@/lib/strings";
import { AssistantUsageCard } from "@/features/ai-assistant/AssistantUsageCard";
import {
  useKnowledgeDocuments,
  useRetryKnowledgeDocument,
  useUploadKnowledgeDocument,
} from "./queries";
import type { KnowledgeStatus } from "./api";

const statusTone: Record<
  KnowledgeStatus,
  "info" | "warning" | "success" | "danger"
> = {
  queued: "info",
  processing: "warning",
  indexed: "success",
  failed: "danger",
};

function prettyStatus(status: KnowledgeStatus) {
  return status === "indexed" ? "Available for search" : humanize(status);
}

export function OrganizationKnowledgePage() {
  const profile = useAdminProfile();
  const documents = useKnowledgeDocuments();
  const upload = useUploadKnowledgeDocument();
  const retry = useRetryKnowledgeDocument();
  const canUpload = hasAdminPermission(profile.data, "organizations.update");
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [tagText, setTagText] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  function clearFieldError(field: string) {
    if (fieldErrors[field]) {
      setFieldErrors((current) => {
        const next = { ...current };
        delete next[field];
        return next;
      });
    }
    setFormError(null);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canUpload) return;
    if (!file) {
      setFieldErrors({ file: "Choose a document to upload." });
      return;
    }
    setFieldErrors({});
    setFormError(null);
    try {
      await upload.mutateAsync({
        file,
        title: title.trim() || file.name,
        tags: [
          ...new Set(
            tagText
              .split(",")
              .map((tag) => tag.trim())
              .filter(Boolean),
          ),
        ],
      });
    } catch (error) {
      const parsed = parseApiError(error);
      const knownFields = ["file", "title", "tags"];
      const nextFieldErrors: Record<string, string> = {};
      let hasUnmappedError = false;
      for (const [field, message] of Object.entries(parsed.fieldErrors)) {
        if (knownFields.includes(field)) nextFieldErrors[field] = message;
        else hasUnmappedError = true;
      }
      setFieldErrors(nextFieldErrors);
      setFormError(
        Object.keys(parsed.fieldErrors).length === 0 || hasUnmappedError
          ? parsed.message
          : null,
      );
      return;
    }
    setFile(null);
    setTitle("");
    setTagText("");
    const input = document.getElementById(
      "knowledge-file",
    ) as HTMLInputElement | null;
    if (input) input.value = "";
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Organization administration"
        title="Knowledge documents"
        description="Manage the private documents that your organization's AI workflows can search."
      />
      <AssistantUsageCard />
      <section className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4 sm:p-5">
        <div className="mb-4 flex items-start gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[var(--vms-surface-subtle)] text-[var(--vms-ink-muted)]">
            <BookOpen className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-semibold">Add knowledge documents</h2>
            <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
              Documents are private to this organization. Once indexed, they
              become available to your enabled AI workflows.
            </p>
          </div>
        </div>
        {!profile.isLoading && !canUpload ? (
          <InlineAlert title="Upload permission required">
            An organization administrator with organization update access can
            add documents.
          </InlineAlert>
        ) : null}
        {formError ? (
          <InlineAlert
            tone="danger"
            title="Document could not be uploaded"
            onDismiss={() => setFormError(null)}
          >
            {formError}
          </InlineAlert>
        ) : null}
        <form onSubmit={submit} className="grid gap-3 md:grid-cols-2">
          <Field
            id="knowledge-file"
            label="Document file"
            required
            error={fieldErrors.file}
          >
            {(control) => (
              <input
                {...control}
                type="file"
                accept=".pdf,.docx,.txt,.md,.csv"
                required
                disabled={!canUpload || upload.isPending}
                onChange={(event) => {
                  setFile(event.target.files?.[0] ?? null);
                  clearFieldError("file");
                }}
                className={`block min-h-11 w-full rounded-[var(--vms-radius-control)] border bg-[var(--vms-surface)] px-3 py-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-[var(--vms-surface-subtle)] file:px-3 file:py-1.5 file:font-semibold ${
                  fieldErrors.file
                    ? "border-[var(--vms-danger)]"
                    : "border-[var(--vms-line)]"
                }`}
              />
            )}
          </Field>
          <Field
            id="knowledge-title"
            label="Display title"
            error={fieldErrors.title}
          >
            {(control) => (
              <input
                {...control}
                value={title}
                onChange={(event) => {
                  setTitle(event.target.value);
                  clearFieldError("title");
                }}
                maxLength={255}
                placeholder={file?.name ?? "e.g. Resident handbook"}
                disabled={!canUpload || upload.isPending}
                className={fieldControlClassName}
              />
            )}
          </Field>
          <Field
            id="knowledge-tags"
            label="Tags (comma separated)"
            error={fieldErrors.tags}
            className="md:col-span-2"
          >
            {(control) => (
              <input
                {...control}
                value={tagText}
                onChange={(event) => {
                  setTagText(event.target.value);
                  clearFieldError("tags");
                }}
                placeholder="policies, residents, operations"
                disabled={!canUpload || upload.isPending}
                className={fieldControlClassName}
              />
            )}
          </Field>
          <div className="md:col-span-2">
            <Button
              type="submit"
              disabled={!file || !canUpload}
              isLoading={upload.isPending}
              leftNode={<Upload className="h-4 w-4" aria-hidden="true" />}
            >
              Upload and process
            </Button>
          </div>
        </form>
      </section>

      <section className="overflow-hidden rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)]">
        <div className="flex items-center justify-between border-b border-[var(--vms-line)] px-4 py-3 sm:px-5">
          <div>
            <h2 className="font-semibold">Document processing</h2>
            <p className="text-sm text-[var(--vms-ink-muted)]">
              Upload, indexing and search availability
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void documents.refetch()}
          >
            Refresh
          </Button>
        </div>
        {documents.isLoading ? (
          <div className="space-y-3 p-5">
            <Skeleton className="h-12" />
            <Skeleton className="h-12" />
          </div>
        ) : documents.isError ? (
          <div className="p-5">
            <InlineAlert
              tone="danger"
              title="Knowledge documents could not be loaded"
              action={
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void documents.refetch()}
                >
                  Retry
                </Button>
              }
            >
              {parseApiError(documents.error).message}
            </InlineAlert>
          </div>
        ) : (documents.data?.length ?? 0) === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="No knowledge documents yet"
            description="Upload a document above to start building this organization's searchable knowledge collection."
          />
        ) : (
          <ul className="divide-y divide-[var(--vms-line)]">
            {documents.data?.map((document) => {
              const version = document.latest_version ?? document.versions?.[0];
              const status = version?.status;
              return (
                <li
                  key={document.id}
                  className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                >
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold">
                      {document.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-[var(--vms-ink-muted)]">
                      {version?.filename ?? "No file version"}
                      {version ? ` · ${formatDate(version.created_at)}` : ""}
                    </p>
                    {version?.tags.length ? (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {version.tags.map((tag) => (
                          <Badge key={tag} variant="secondary">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    ) : null}
                    {version?.error_code ? (
                      <p className="mt-1 text-xs text-[var(--vms-danger)]">
                        Processing failed ({version.error_code})
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {status ? (
                      <Badge variant={statusTone[status]}>
                        {prettyStatus(status)}
                      </Badge>
                    ) : (
                      <Badge variant="neutral">Queued</Badge>
                    )}
                    {status === "failed" && version ? (
                      <Button
                        variant="outline"
                        size="sm"
                        isLoading={retry.isPending}
                        onClick={() =>
                          retry.mutate({
                            documentId: document.id,
                            versionId: version.id,
                          })
                        }
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        Retry
                      </Button>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
