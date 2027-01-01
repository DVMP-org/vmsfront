"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { ErrorMessage } from "./form/ErrorMessage";

interface CheckboxProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: React.ReactNode;
  description?: React.ReactNode;
  /** Tighter row for dense settings lists; the default keeps a 44px target. */
  compact?: boolean;
  error?: string;
}

export const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(
  (
    {
      label,
      description,
      compact = false,
      error,
      className,
      id,
      "aria-describedby": ariaDescribedBy,
      "aria-invalid": ariaInvalid,
      ...props
    },
    ref,
  ) => {
    const generatedId = React.useId();
    const inputId = id || `checkbox-${generatedId.replace(/:/g, "")}`;
    const descriptionId = `${inputId}-description`;
    const errorId = error ? `${inputId}-error` : undefined;
    const describedBy =
      [ariaDescribedBy, description ? descriptionId : undefined, errorId]
        .filter(Boolean)
        .join(" ") || undefined;
    const invalid =
      Boolean(error) ||
      (ariaInvalid !== undefined &&
        ariaInvalid !== false &&
        ariaInvalid !== "false");

    return (
      <div className="text-sm text-[var(--vms-ink)]">
        <label
          htmlFor={inputId}
          className={cn(
            "flex cursor-pointer touch-manipulation items-center gap-3",
            compact ? "min-h-9 py-1" : "min-h-11 py-2",
            invalid && "text-[var(--vms-danger)]",
          )}
        >
          <input
            id={inputId}
            type="checkbox"
            ref={ref}
            aria-invalid={error ? true : ariaInvalid}
            aria-describedby={describedBy}
            className={cn(
              "h-4 w-4 shrink-0 cursor-pointer accent-[var(--vms-action)]",
              "aria-[invalid=true]:accent-[var(--vms-danger)]",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)] focus-visible:ring-offset-2",
              "aria-[invalid=true]:focus-visible:ring-[var(--vms-danger)]",
              "disabled:cursor-not-allowed disabled:opacity-50",
              className,
            )}
            {...props}
          />
          {label && <span className="font-medium leading-5">{label}</span>}
        </label>
        {description && (
          <p
            id={descriptionId}
            className={cn(
              "ml-7 text-xs leading-5 text-[var(--vms-ink-muted)]",
              compact ? "-mt-0.5 pb-1" : "-mt-1 pb-2",
            )}
          >
            {description}
          </p>
        )}
        <ErrorMessage id={errorId} error={error} className="ml-7" />
      </div>
    );
  },
);

Checkbox.displayName = "Checkbox";
