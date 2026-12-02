"use client";

import { useRef, useState, type DragEvent, type ReactNode } from "react";
import { Upload } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

/** A folder-aware target for uploading local document files. */
export function DocumentDropTarget({
  folderId,
  onFiles,
  children,
  className,
  uploadLabel,
  disabled = false,
}: {
  folderId: string | null;
  onFiles: (files: File[], folderId: string | null) => void;
  children: ReactNode;
  className?: string;
  uploadLabel?: string;
  disabled?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const takeFiles = (files: FileList | File[]) => {
    const selected = Array.from(files);
    if (selected.length && !disabled) onFiles(selected, folderId);
  };

  function stopAndDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
    if (event.dataTransfer.files.length) takeFiles(event.dataTransfer.files);
  }

  return (
    <div
      className={cn(
        "relative",
        isDragging && "rounded-xl ring-2 ring-[var(--vms-focus)] ring-offset-2",
        disabled && "opacity-60",
        className,
      )}
      onDragOver={(event) => {
        if (disabled || !Array.from(event.dataTransfer.types).includes("Files"))
          return;
        event.preventDefault();
        event.stopPropagation();
        setIsDragging(true);
      }}
      onDragLeave={(event) => {
        const nextTarget = event.relatedTarget;
        if (
          !(nextTarget instanceof Node) ||
          !event.currentTarget.contains(nextTarget)
        ) {
          setIsDragging(false);
        }
      }}
      onDrop={stopAndDrop}
      data-drop-folder={folderId ?? "root"}
    >
      {children}
      {uploadLabel ? (
        <>
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.ppt,.pptx"
            multiple
            className="sr-only"
            disabled={disabled}
            onChange={(event) => {
              if (event.target.files) takeFiles(event.target.files);
              event.target.value = "";
            }}
          />
          <Button
            type="button"
            variant="outline"
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
          >
            <Upload aria-hidden className="size-4" />
            {uploadLabel}
          </Button>
        </>
      ) : null}
      {isDragging ? (
        <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center rounded-xl bg-[var(--vms-surface)]/90 text-sm font-semibold text-[var(--vms-ink)]">
          Drop to add to {folderId ? "this folder" : "the root"}
        </div>
      ) : null}
    </div>
  );
}
