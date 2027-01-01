"use client";

import { useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  History,
  Loader2,
  RotateCcw,
  Upload,
  XCircle,
} from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Field } from "@/components/ui/form/Field";
import { FormDrawer } from "@/components/ui/form/FormDrawer";
import { FormSection } from "@/components/ui/form/FormSection";
import { formatDateTime } from "@/lib/datetime";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import { humanize } from "@/lib/strings";

import type { SiteEmployeeImport } from "./api";
import {
  useSiteEmployeeImport,
  useSiteEmployeeImports,
  useStartSiteEmployeeImport,
} from "./queries";

export const SITE_EMPLOYEE_IMPORT_TEMPLATE = [
  "name,email,phone,employee_number,roles,status",
  "Ada Spark,ada@example.test,+15555550101,E-101,electrician,active",
  "Cal Cleaner,cal@example.test,,E-102,cleaner;security_officer,active",
].join("\n");

function downloadTemplate() {
  const blob = new Blob(["\uFEFF", SITE_EMPLOYEE_IMPORT_TEMPLATE], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "site-employees-template.csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

function ImportResultPanel({ result }: { result: SiteEmployeeImport }) {
  const failures = result.results.filter((row) => !row.success);
  const successLabel = `${result.successful_rows} imported, ${result.failed_rows} failed`;
  const allSucceeded = result.failed_rows === 0;

  return (
    <div className="space-y-4">
      <InlineAlert
        tone={allSucceeded ? "success" : "warning"}
        title={
          allSucceeded
            ? `${result.successful_rows} employee${
                result.successful_rows === 1 ? "" : "s"
              } imported`
            : successLabel
        }
      >
        {result.total_rows} row{result.total_rows === 1 ? "" : "s"} processed.
        Valid rows were saved to the employee register.
      </InlineAlert>

      {failures.length > 0 ? (
        <div className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)]">
          <p className="border-b border-[var(--vms-line)] px-3 py-2 text-xs font-semibold uppercase tracking-[0.1em] text-[var(--vms-ink-muted)]">
            Row errors
          </p>
          <ul className="divide-y divide-[var(--vms-line)]">
            {failures.slice(0, 8).map((failure) => (
              <li
                key={`${failure.row}-${failure.email || failure.name}`}
                className="flex gap-2 px-3 py-2 text-xs leading-5"
              >
                <XCircle
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--vms-danger)]"
                  aria-hidden="true"
                />
                <span className="min-w-0">
                  <span className="font-semibold text-[var(--vms-ink)]">
                    Row {failure.row}
                    {failure.name ? ` · ${failure.name}` : ""}
                  </span>
                  <span className="block text-[var(--vms-ink-muted)]">
                    {failure.error || "Row could not be imported."}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          {failures.length > 8 ? (
            <p className="border-t border-[var(--vms-line)] px-3 py-2 text-[11px] text-[var(--vms-ink-muted)]">
              {failures.length - 8} more row error
              {failures.length - 8 === 1 ? "" : "s"} not shown.
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Queue a CSV import for Site employees.
 *
 * The server stores the file as a durable artifact and processes rows in a
 * background job, so this drawer polls the import run and shows row-level
 * results without blocking the employee register.
 */
export function EmployeeImportDrawer({
  isOpen,
  onClose,
  siteId,
}: {
  isOpen: boolean;
  onClose: () => void;
  siteId: string | undefined;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [importId, setImportId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const startImport = useStartSiteEmployeeImport(siteId);
  const runQuery = useSiteEmployeeImport(siteId, importId);
  const history = useSiteEmployeeImports(
    siteId,
    { page: 1, page_size: 5 },
    isOpen,
  );

  const result = runQuery.data;
  const waiting =
    Boolean(importId) &&
    !runQuery.isError &&
    (!result || result.status === "queued" || result.status === "running");
  const terminal = Boolean(
    result && result.status !== "queued" && result.status !== "running",
  );

  const selectedFileSize = useMemo(() => {
    if (!file) return "";
    const kilobytes = file.size / 1024;
    return kilobytes >= 1024
      ? `${(kilobytes / 1024).toFixed(1)} MB`
      : `${Math.max(1, Math.round(kilobytes))} KB`;
  }, [file]);

  const startError = startImport.isError
    ? parseApiError(startImport.error)
    : null;
  const mappedStartErrors = startError
    ? mapApiFieldErrors(startError.fieldErrors, {
        file: "employee-import-file",
        file_name: "employee-import-file",
        filename: "employee-import-file",
      })
    : { errors: {}, hasUnmappedErrors: false };
  const startErrorAlert =
    startError &&
    (mappedStartErrors.hasUnmappedErrors ||
      !Object.keys(mappedStartErrors.errors).length)
      ? startError.message
      : null;
  const errorMessage =
    startErrorAlert ??
    (runQuery.isError ? parseApiError(runQuery.error).message : null);
  const fileFieldError =
    fileError ?? mappedStartErrors.errors["employee-import-file"];

  const canSubmit =
    Boolean(siteId && file) && !importId && !startImport.isPending;

  function resetForAnother() {
    setImportId(null);
    setFile(null);
    setFileError(null);
    startImport.reset();
    if (inputRef.current) inputRef.current.value = "";
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || !siteId || importId) return;
    startImport.mutate(file, {
      onSuccess: (queued) => {
        setImportId(queued.id);
      },
    });
  }

  const submitLabel = importId
    ? waiting
      ? "Importing"
      : result?.status === "failed"
        ? "Import failed"
        : "Import complete"
    : "Start import";

  return (
    <FormDrawer
      isOpen={isOpen}
      onClose={onClose}
      title="Import employees"
      description="Upload a CSV to add employees in the background. Valid rows are saved even if other rows fail."
      onSubmit={submit}
      submitLabel={submitLabel}
      isSubmitting={startImport.isPending}
      canSubmit={canSubmit}
      error={errorMessage}
      footerNote="Each row is validated separately. The roles column accepts role names or codes."
      size="lg"
    >
      {!importId ? (
        <>
          <FormSection
            title="Download the template"
            description="Keep the header row and delete the sample employees before uploading."
          >
            <div className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-[var(--vms-ink)]">
                <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
                Site employee CSV template
              </p>
              <p className="mt-1 text-xs leading-5 text-[var(--vms-ink-muted)]">
                Required columns: name and email. Optional: phone,
                employee_number, roles, status. Separate multiple roles with
                semicolons or pipes. If roles contain commas, wrap the value in
                double quotes.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3 min-h-11"
                onClick={downloadTemplate}
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Download template
              </Button>
            </div>
          </FormSection>

          <FormSection
            title="Upload the CSV"
            description="Use a UTF-8 CSV file up to the configured import limit."
          >
            <Field
              id="employee-import-file"
              label="Employee CSV file"
              required
              error={fileFieldError}
              description={
                file
                  ? `${file.name} · ${selectedFileSize}`
                  : "Choose the completed template or a CSV with the required columns."
              }
            >
              {(control) => (
                <label
                  className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-[var(--vms-radius-control)] border px-3 text-sm transition-colors focus-within:ring-2 ${
                    fileFieldError
                      ? "border-[var(--vms-danger)] bg-[var(--vms-danger-subtle)] text-[var(--vms-danger)] focus-within:ring-[var(--vms-danger)]"
                      : "border-dashed border-[var(--vms-line-strong)] bg-[var(--vms-surface)] text-[var(--vms-ink-muted)] hover:bg-[var(--vms-surface-subtle)] focus-within:ring-[var(--vms-focus)]"
                  }`}
                >
                  <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="min-w-0 truncate">
                    {file ? file.name : "Choose a CSV file"}
                  </span>
                  <input
                    {...control}
                    ref={inputRef}
                    id="employee-import-file"
                    type="file"
                    accept=".csv,text/csv"
                    className="sr-only"
                    onChange={(event) => {
                      const selected = event.target.files?.[0] ?? null;
                      if (
                        selected &&
                        !selected.name.toLowerCase().endsWith(".csv")
                      ) {
                        setFile(null);
                        setFileError("Choose a file with the .csv extension.");
                        event.currentTarget.value = "";
                        return;
                      }
                      setFile(selected);
                      setFileError(
                        selected ? null : "Choose a CSV file to continue.",
                      );
                      if (startImport.isError) startImport.reset();
                    }}
                    disabled={startImport.isPending}
                  />
                </label>
              )}
            </Field>
            {file ? (
              <p className="flex items-center gap-1.5 text-xs text-[var(--vms-ink-muted)]">
                <CheckCircle2
                  className="h-3.5 w-3.5 text-[var(--vms-success)]"
                  aria-hidden="true"
                />
                Ready to import {file.name}.
              </p>
            ) : null}
          </FormSection>

          <FormSection
            title="Recent imports"
            description="Select an import to review its row results."
          >
            {history.isPending ? (
              <p role="status" className="text-sm text-[var(--vms-ink-muted)]">
                Loading import history…
              </p>
            ) : history.isError ? (
              <InlineAlert tone="warning" title="Import history unavailable">
                {parseApiError(history.error).message}
              </InlineAlert>
            ) : history.data?.items.length ? (
              <ul className="divide-y divide-[var(--vms-line)] rounded-[var(--vms-radius-control)] border border-[var(--vms-line)]">
                {history.data.items.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className="flex w-full items-center justify-between gap-3 px-3 py-3 text-left transition-colors hover:bg-[var(--vms-surface-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                      onClick={() => {
                        setFile(null);
                        setFileError(null);
                        if (startImport.isError) startImport.reset();
                        setImportId(item.id);
                      }}
                    >
                      <span className="min-w-0">
                        <span className="flex items-center gap-2 text-sm font-medium text-[var(--vms-ink)]">
                          <History
                            className="h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span className="truncate">
                            {item.file_name || "Employee import"}
                          </span>
                        </span>
                        <span className="mt-0.5 block text-xs text-[var(--vms-ink-muted)]">
                          {formatDateTime(item.created_at)} ·{" "}
                          {item.successful_rows} imported, {item.failed_rows}{" "}
                          failed
                        </span>
                      </span>
                      <Badge
                        variant={
                          item.status === "completed"
                            ? item.failed_rows
                              ? "warning"
                              : "success"
                            : item.status === "failed"
                              ? "danger"
                              : "info"
                        }
                      >
                        {humanize(item.status)}
                      </Badge>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-[var(--vms-ink-muted)]">
                No employee imports yet.
              </p>
            )}
          </FormSection>
        </>
      ) : null}

      {importId && waiting ? (
        <InlineAlert tone="info" title="Import in progress">
          <span className="flex items-center gap-2">
            <Loader2
              className="h-4 w-4 animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
            Processing the file in the background. Results appear here
            automatically.
          </span>
        </InlineAlert>
      ) : null}

      {result?.status === "failed" ? (
        <InlineAlert tone="danger" title="Import failed">
          The file could not be processed
          {result.error_code ? ` (${result.error_code})` : ""}. Check the file
          and try again.
        </InlineAlert>
      ) : null}

      {result?.status === "completed" ? (
        <ImportResultPanel result={result} />
      ) : null}

      {terminal ? (
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          onClick={resetForAnother}
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Import another file
        </Button>
      ) : null}
    </FormDrawer>
  );
}
