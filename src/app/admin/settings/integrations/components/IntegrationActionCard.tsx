"use client";

import { useState, type FormEvent } from "react";
import { ListRestart, WandSparkles } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import {
  Field,
  SelectControl,
  fieldControlClassName,
} from "@/components/ui/form/Field";
import { Input } from "@/components/ui/Input";
import { parseApiError } from "@/lib/error-utils";
import { useRunIntegrationAdminAction } from "@/hooks/use-integrations";
import type {
  IntegrationAdminAction,
  IntegrationAdminActionField,
  IntegrationAdminActionResult,
} from "@/types/integration";

function isSuccessful(result: Record<string, unknown> | undefined) {
  return result?.success === true;
}

export function IntegrationActionCard({
  action,
  integrationId,
  disabled,
  onCredentialUpdate,
  onBindingsApplied,
}: {
  action: IntegrationAdminAction;
  integrationId: string;
  disabled: boolean;
  onCredentialUpdate: (key: string, value: string) => void;
  onBindingsApplied: () => void;
}) {
  const runAction = useRunIntegrationAdminAction(integrationId);
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      action.fields.flatMap((field) =>
        field.default_value ? [[field.key, field.default_value]] : [],
      ),
    ),
  );
  const [fieldOptions, setFieldOptions] = useState<
    Record<string, Array<{ label: string; value: string; disabled: boolean }>>
  >({});
  const [result, setResult] = useState<IntegrationAdminActionResult | null>(
    null,
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const loadOptions = async (field: IntegrationAdminActionField) => {
    if (!field.options_action) return;
    setFormError(null);
    try {
      const response = await runAction.mutateAsync({
        actionKey: field.options_action,
        input: {},
      });
      const rows = response.result.templates;
      if (!Array.isArray(rows)) {
        setFormError("The provider did not return a template list.");
        return;
      }
      setFieldOptions((current) => ({
        ...current,
        [field.key]: rows.flatMap((row) => {
          if (!row || typeof row !== "object") return [];
          const data = row as Record<string, unknown>;
          const value = data[field.option_value_key ?? "id"];
          const label = data[field.option_label_key ?? "label"];
          if (typeof value !== "string" || typeof label !== "string") return [];
          const disabledKey = field.option_disabled_key;
          return [
            {
              label,
              value,
              disabled: Boolean(disabledKey && data[disabledKey]),
            },
          ];
        }),
      }));
    } catch (error) {
      setFormError(parseApiError(error).message);
    }
  };

  const execute = async () => {
    setFormError(null);
    setFieldErrors({});
    setResult(null);
    try {
      const response = await runAction.mutateAsync({
        actionKey: action.key,
        input: values,
      });
      setResult(response);
      if (isSuccessful(response.result) && action.credential_bindings.length) {
        const updates = response.result.credential_updates;
        if (updates && typeof updates === "object") {
          for (const key of action.credential_bindings) {
            const value = (updates as Record<string, unknown>)[key];
            if (typeof value === "string") onCredentialUpdate(key, value);
          }
          onBindingsApplied();
        }
      }
    } catch (error) {
      const parsed = parseApiError(error);
      const knownFields = action.fields.map((field) => field.key);
      const nextFieldErrors = Object.fromEntries(
        Object.entries(parsed.fieldErrors).filter(([key]) =>
          knownFields.includes(key),
        ),
      );
      const hasUnmappedError = Object.keys(parsed.fieldErrors).some(
        (key) => !knownFields.includes(key),
      );
      setFieldErrors(nextFieldErrors);
      setFormError(
        Object.keys(parsed.fieldErrors).length === 0 || hasUnmappedError
          ? parsed.message
          : null,
      );
    }
  };

  function clearFieldError(key: string) {
    setFormError(null);
    setFieldErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void execute();
  };

  const hasFields = action.fields.length > 0;
  return (
    <section className="rounded-md border border-[var(--vms-line)] p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-[var(--vms-ink)]">
            {action.label}
          </h3>
          <p className="mt-1 text-xs leading-5 text-[var(--vms-ink-muted)]">
            {action.description}
          </p>
        </div>
        {!hasFields ? (
          <Button
            type="button"
            variant="secondary"
            className="min-h-11"
            disabled={disabled || runAction.isPending}
            onClick={() => void execute()}
            leftNode={<ListRestart className="h-4 w-4" aria-hidden="true" />}
          >
            {runAction.isPending ? "Loading…" : action.label}
          </Button>
        ) : null}
      </div>

      {hasFields ? (
        <form onSubmit={submit} className="mt-4 space-y-4">
          {action.fields.map((field) => {
            const value = values[field.key] ?? "";
            const options =
              field.type === "remote_select"
                ? (fieldOptions[field.key] ?? [])
                : field.options;
            const fieldId = `integration-${action.key.replace(/[^a-zA-Z0-9_-]/g, "-")}-${field.key}`;
            return (
              <div key={field.key} className="space-y-1.5">
                {field.type === "text" ? (
                  <Field
                    id={fieldId}
                    label={field.label}
                    required={field.required}
                    description={field.description ?? undefined}
                    error={fieldErrors[field.key]}
                  >
                    {(control) => (
                      <Input
                        {...control}
                        value={value}
                        onChange={(inputEvent) => {
                          setValues((current) => ({
                            ...current,
                            [field.key]: inputEvent.target.value,
                          }));
                          clearFieldError(field.key);
                        }}
                        disabled={disabled || runAction.isPending}
                      />
                    )}
                  </Field>
                ) : (
                  <Field
                    id={fieldId}
                    label={field.label}
                    required={field.required}
                    description={field.description ?? undefined}
                    error={fieldErrors[field.key]}
                  >
                    {(control) =>
                      field.type === "textarea" ? (
                        <textarea
                          {...control}
                          value={value}
                          rows={4}
                          disabled={disabled || runAction.isPending}
                          onChange={(inputEvent) => {
                            setValues((current) => ({
                              ...current,
                              [field.key]: inputEvent.target.value,
                            }));
                            clearFieldError(field.key);
                          }}
                          className={`${fieldControlClassName} min-h-28 resize-y`}
                        />
                      ) : (
                        <SelectControl
                          {...control}
                          value={value}
                          disabled={
                            disabled ||
                            runAction.isPending ||
                            (field.type === "remote_select" &&
                              options.length === 0)
                          }
                          onChange={(inputEvent) => {
                            setValues((current) => ({
                              ...current,
                              [field.key]: inputEvent.target.value,
                            }));
                            clearFieldError(field.key);
                          }}
                        >
                          <option value="">
                            Select {field.label.toLowerCase()}
                          </option>
                          {options.map((option) => (
                            <option
                              key={option.value}
                              value={option.value}
                              disabled={Boolean(
                                "disabled" in option && option.disabled,
                              )}
                            >
                              {option.label}
                            </option>
                          ))}
                        </SelectControl>
                      )
                    }
                  </Field>
                )}
                {field.type === "remote_select" ? (
                  <Button
                    type="button"
                    variant="ghost"
                    className="min-h-11"
                    disabled={disabled || runAction.isPending}
                    onClick={() => void loadOptions(field)}
                    leftNode={
                      <ListRestart className="h-4 w-4" aria-hidden="true" />
                    }
                  >
                    Refresh options
                  </Button>
                ) : null}
              </div>
            );
          })}
          <Button
            type="submit"
            className="min-h-11"
            disabled={disabled || runAction.isPending}
            leftNode={<WandSparkles className="h-4 w-4" aria-hidden="true" />}
          >
            {runAction.isPending ? "Working…" : action.label}
          </Button>
        </form>
      ) : null}

      {formError ? (
        <InlineAlert tone="danger" title="Action could not be completed">
          {formError}
        </InlineAlert>
      ) : null}
      {result ? (
        <div className="mt-4" role="status">
          <InlineAlert
            tone={isSuccessful(result.result) ? "success" : "warning"}
            title={
              isSuccessful(result.result)
                ? "Action completed"
                : "Provider response"
            }
          >
            {typeof result.result.message === "string"
              ? result.result.message
              : isSuccessful(result.result)
                ? "The provider returned a successful response."
                : typeof result.result.error === "string"
                  ? result.result.error
                  : "The provider did not complete the action."}
          </InlineAlert>
          {isSuccessful(result.result) && action.credential_bindings.length ? (
            <p className="mt-2 text-xs text-[var(--vms-ink-muted)]">
              The selected values are in the credential form. Save credentials
              to apply them.
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
