"use client";

import * as React from "react";
import { Button } from "./Button";
import {
  cn,
  ControlSpinner,
  IconAlertCircle,
  IconChevronDown,
  IconInfo,
  renderIcon,
  type IconComponent,
} from "./utils";

export interface FieldControlProps {
  id: string;
  required: boolean;
  "aria-describedby"?: string;
  "aria-errormessage"?: string;
  "aria-invalid"?: true;
}

export interface FieldProps {
  id: string;
  label: string;
  children: (control: FieldControlProps) => React.ReactNode;
  description?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  className?: string;
  icon?: IconComponent;
}

export function FormLabel({
  htmlFor,
  children,
  showAsterisk,
  error,
  className,
}: {
  htmlFor?: string;
  children: React.ReactNode;
  showAsterisk?: boolean;
  error?: boolean | string;
  className?: string;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className={cn(
        "vms-ui-label",
        error ? "vms-ui-label--error" : undefined,
        className,
      )}
    >
      {showAsterisk ? (
        <>
          {children}
          <span aria-hidden="true" className="vms-ui-required">
            *
          </span>
          <span className="vms-ui-sr-only"> (required)</span>
        </>
      ) : (
        children
      )}
    </label>
  );
}

export function ErrorMessage({
  id,
  error,
  className,
}: {
  id?: string;
  error?: string;
  className?: string;
}) {
  if (!error) return null;
  return (
    <p id={id} role="alert" className={cn("vms-ui-error-message", className)}>
      <IconAlertCircle className="vms-ui-icon-sm" />
      <span>{error}</span>
    </p>
  );
}

export function InfoHint({
  content,
  label = "More information",
  className,
}: {
  content: React.ReactNode;
  label?: string;
  className?: string;
}) {
  return (
    <span className={cn("vms-ui-tooltip", className)} tabIndex={0}>
      <button type="button" aria-label={label} className="vms-ui-info-hint">
        <IconInfo className="vms-ui-icon-sm" />
      </button>
      <span role="tooltip" className="vms-ui-tooltip__content">
        {content}
      </span>
    </span>
  );
}

export function Field({
  id,
  label,
  children,
  description,
  hint,
  error,
  required = false,
  className,
  icon: Icon,
}: FieldProps) {
  const descriptionId = description ? `${id}-description` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy =
    [descriptionId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cn("vms-ui-field", className)}>
      <div className="vms-ui-field__label-row">
        <FormLabel htmlFor={id} showAsterisk={required} error={Boolean(error)}>
          {label}
        </FormLabel>
        {hint ? <InfoHint content={hint} label={`About ${label}`} /> : null}
      </div>
      <div
        className={cn(
          "vms-ui-field__control",
          Icon && "vms-ui-field__control--icon",
        )}
      >
        {Icon ? (
          <Icon className="vms-ui-field__icon" aria-hidden="true" />
        ) : null}
        {children({
          id,
          required,
          "aria-describedby": describedBy,
          "aria-errormessage": errorId,
          "aria-invalid": error ? true : undefined,
        })}
      </div>
      {description ? (
        <p id={descriptionId} className="vms-ui-field__description">
          {description}
        </p>
      ) : null}
      <ErrorMessage id={errorId} error={error} />
    </div>
  );
}

export const fieldControlClassName = "vms-ui-control";

export interface InputProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "size"
> {
  label?: string;
  error?: string;
  description?: React.ReactNode;
  hint?: string;
  showAsterisk?: boolean;
  leftNode?: React.ReactNode;
  rightNode?: React.ReactNode;
  icon?: IconComponent;
  isLoading?: boolean;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      className,
      label,
      error,
      description,
      hint,
      showAsterisk,
      leftNode,
      rightNode,
      icon: Icon,
      isLoading,
      id,
      disabled,
      "aria-describedby": ariaDescribedBy,
      "aria-invalid": ariaInvalid,
      ...props
    },
    ref,
  ) => {
    const generatedId = React.useId();
    const inputId = id || `input-${generatedId.replace(/:/g, "")}`;
    const descriptionId = description ? `${inputId}-description` : undefined;
    const errorId = error ? `${inputId}-error` : undefined;
    const describedBy =
      [ariaDescribedBy, descriptionId, errorId].filter(Boolean).join(" ") ||
      undefined;
    const invalid =
      Boolean(error) ||
      (ariaInvalid !== undefined &&
        ariaInvalid !== false &&
        ariaInvalid !== "false");

    return (
      <div className="vms-ui-field">
        {label ? (
          <div className="vms-ui-field__label-row">
            <FormLabel
              htmlFor={inputId}
              showAsterisk={showAsterisk}
              error={invalid}
            >
              {label}
            </FormLabel>
            {hint ? <InfoHint content={hint} label={`About ${label}`} /> : null}
          </div>
        ) : null}
        <div
          className={cn(
            "vms-ui-control-shell",
            invalid && "vms-ui-control-shell--error",
            isLoading && "vms-ui-control-shell--loading",
            className,
          )}
        >
          {leftNode ? (
            <span className="vms-ui-control-side">{leftNode}</span>
          ) : null}
          {Icon && !leftNode ? (
            <Icon className="vms-ui-control-icon" aria-hidden="true" />
          ) : null}
          <input
            {...props}
            ref={ref}
            id={inputId}
            disabled={disabled || isLoading}
            aria-invalid={error ? true : invalid || undefined}
            aria-describedby={describedBy}
            aria-busy={isLoading || undefined}
            className={cn(fieldControlClassName, "vms-ui-control--inner")}
          />
          {isLoading ? (
            <ControlSpinner className="vms-ui-control-spinner" />
          ) : null}
          {rightNode ? (
            <span className="vms-ui-control-side">{rightNode}</span>
          ) : null}
        </div>
        {description ? (
          <p id={descriptionId} className="vms-ui-field__description">
            {description}
          </p>
        ) : null}
        <ErrorMessage id={errorId} error={error} />
      </div>
    );
  },
);
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement> & {
    label?: string;
    error?: string;
    description?: string;
    hint?: string;
    showAsterisk?: boolean;
  }
>(
  (
    { className, label, error, description, hint, showAsterisk, id, ...props },
    ref,
  ) => {
    const generatedId = React.useId();
    const textareaId = id || `textarea-${generatedId.replace(/:/g, "")}`;
    const descriptionId = description ? `${textareaId}-description` : undefined;
    const errorId = error ? `${textareaId}-error` : undefined;
    return (
      <div className="vms-ui-field">
        {label ? (
          <div className="vms-ui-field__label-row">
            <FormLabel
              htmlFor={textareaId}
              showAsterisk={showAsterisk}
              error={Boolean(error)}
            >
              {label}
            </FormLabel>
            {hint ? <InfoHint content={hint} label={`About ${label}`} /> : null}
          </div>
        ) : null}
        <textarea
          {...props}
          ref={ref}
          id={textareaId}
          aria-invalid={error ? true : props["aria-invalid"]}
          aria-describedby={
            [descriptionId, errorId].filter(Boolean).join(" ") || undefined
          }
          className={cn(fieldControlClassName, className)}
        />
        {description ? (
          <p id={descriptionId} className="vms-ui-field__description">
            {description}
          </p>
        ) : null}
        <ErrorMessage id={errorId} error={error} />
      </div>
    );
  },
);
Textarea.displayName = "Textarea";

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement> & {
    label?: string;
    error?: string;
    description?: string;
    hint?: string;
    showAsterisk?: boolean;
  }
>(
  (
    { className, label, error, description, hint, showAsterisk, id, ...props },
    ref,
  ) => {
    const generatedId = React.useId();
    const selectId = id || `select-${generatedId.replace(/:/g, "")}`;
    const descriptionId = description ? `${selectId}-description` : undefined;
    const errorId = error ? `${selectId}-error` : undefined;
    const control = (
      <span className="vms-ui-select">
        <select
          {...props}
          ref={ref}
          id={selectId}
          aria-invalid={error ? true : props["aria-invalid"]}
          aria-describedby={
            [descriptionId, errorId].filter(Boolean).join(" ") || undefined
          }
          className={cn(
            fieldControlClassName,
            "vms-ui-select__control",
            className,
          )}
        />
        <IconChevronDown className="vms-ui-select__chevron" />
      </span>
    );
    if (!label && !description && !error && !hint) return control;
    return (
      <div className="vms-ui-field">
        {label ? (
          <div className="vms-ui-field__label-row">
            <FormLabel
              htmlFor={selectId}
              showAsterisk={showAsterisk}
              error={Boolean(error)}
            >
              {label}
            </FormLabel>
            {hint ? <InfoHint content={hint} label={`About ${label}`} /> : null}
          </div>
        ) : null}
        {control}
        {description ? (
          <p id={descriptionId} className="vms-ui-field__description">
            {description}
          </p>
        ) : null}
        <ErrorMessage id={errorId} error={error} />
      </div>
    );
  },
);
Select.displayName = "Select";

export const Checkbox = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement> & {
    label?: React.ReactNode;
    description?: React.ReactNode;
    hint?: string;
    compact?: boolean;
    error?: string;
  }
>(
  (
    {
      label,
      description,
      hint,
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
    const hintLabel =
      typeof label === "string" ? `About ${label}` : undefined;
    const invalid =
      Boolean(error) ||
      (ariaInvalid !== undefined &&
        ariaInvalid !== false &&
        ariaInvalid !== "false");
    return (
      <div
        className={cn("vms-ui-checkbox", compact && "vms-ui-checkbox--compact")}
      >
        <div className="vms-ui-checkbox__row">
          <label
            htmlFor={inputId}
            className={cn(
              "vms-ui-checkbox__label",
              invalid && "vms-ui-checkbox__label--error",
            )}
          >
            <input
              id={inputId}
              type="checkbox"
              ref={ref}
              aria-invalid={error ? true : ariaInvalid}
              aria-describedby={describedBy}
              className={cn("vms-ui-checkbox__input", className)}
              {...props}
            />
            {label ? <span>{label}</span> : null}
          </label>
          {hint ? <InfoHint content={hint} label={hintLabel} /> : null}
        </div>
        {description ? (
          <p id={descriptionId} className="vms-ui-checkbox__description">
            {description}
          </p>
        ) : null}
        <ErrorMessage id={errorId} error={error} />
      </div>
    );
  },
);
Checkbox.displayName = "Checkbox";

export function Switch({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  id,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
  id?: string;
}) {
  const descriptionId = id ? `${id}-description` : undefined;
  return (
    <button
      type="button"
      id={id}
      role="switch"
      aria-checked={checked}
      aria-label={label}
      aria-describedby={descriptionId}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn("vms-ui-switch", checked && "vms-ui-switch--checked")}
    >
      <span aria-hidden="true" className="vms-ui-switch__thumb" />
      {description ? (
        <span id={descriptionId} className="vms-ui-sr-only">
          {description}
        </span>
      ) : null}
    </button>
  );
}

export { Button, Input };
