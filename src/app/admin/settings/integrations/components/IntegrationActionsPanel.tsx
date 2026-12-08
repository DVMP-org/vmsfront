"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ListRestart, Settings2, WandSparkles } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { parseApiError } from "@/lib/error-utils";
import {
  useIntegrationAdminActions,
  useRunIntegrationAdminAction,
} from "@/hooks/use-integrations";
import type {
  IntegrationAdminAction,
  IntegrationAdminActionField,
  IntegrationAdminActionResult,
} from "@/types/integration";

interface IntegrationActionsPanelProps {
  integrationId: string;
  enabled: boolean;
  configured: boolean;
  verificationPending: boolean;
  onVerifySavedCredentials: () => Promise<boolean>;
  onCredentialUpdate: (key: string, value: string) => void;
}

function isSuccessful(result: Record<string, unknown> | undefined) {
  return result?.success === true;
}

function ActionCard({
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
  const [result, setResult] = useState<IntegrationAdminActionResult | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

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
          const value = (row as Record<string, unknown>)[field.option_value_key ?? "id"];
          const label = (row as Record<string, unknown>)[field.option_label_key ?? "label"];
          if (typeof value !== "string" || typeof label !== "string") return [];
          const disabledKey = field.option_disabled_key;
          return [
            {
              label,
              value,
              disabled: Boolean(
                disabledKey && (row as Record<string, unknown>)[disabledKey],
              ),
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
      setFormError(parseApiError(error).message);
    }
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void execute();
  };

  const hasFields = action.fields.length > 0;
  return (
    <section className="rounded-md border border-[var(--vms-line)] p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-[var(--vms-ink)]">{action.label}</h3>
          <p className="mt-1 text-xs leading-5 text-[var(--vms-ink-muted)]">{action.description}</p>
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
                ? fieldOptions[field.key] ?? []
                : field.options;
            return (
              <div key={field.key} className="space-y-1.5">
                {field.type === "text" ? (
                  <Input
                    label={field.label}
                    value={value}
                    required={field.required}
                    description={field.description ?? undefined}
                    onChange={(inputEvent) =>
                      setValues((current) => ({
                        ...current,
                        [field.key]: inputEvent.target.value,
                      }))
                    }
                    disabled={disabled || runAction.isPending}
                  />
                ) : (
                  <label className="block space-y-1.5 text-sm font-medium text-[var(--vms-ink)]">
                    <span>{field.label}{field.required ? <span className="ml-1 text-[var(--vms-danger)]">*</span> : null}</span>
                    {field.type === "textarea" ? (
                      <textarea
                        value={value}
                        required={field.required}
                        rows={4}
                        disabled={disabled || runAction.isPending}
                        onChange={(inputEvent) =>
                          setValues((current) => ({
                            ...current,
                            [field.key]: inputEvent.target.value,
                          }))
                        }
                        className="min-h-28 w-full rounded-md border border-[var(--vms-line)] bg-[var(--vms-surface)] px-3 py-2 text-sm text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)] disabled:opacity-60"
                      />
                    ) : (
                      <select
                        value={value}
                        required={field.required}
                        disabled={disabled || runAction.isPending || (field.type === "remote_select" && options.length === 0)}
                        onChange={(inputEvent) =>
                          setValues((current) => ({
                            ...current,
                            [field.key]: inputEvent.target.value,
                          }))
                        }
                        className="min-h-11 w-full rounded-md border border-[var(--vms-line)] bg-[var(--vms-surface)] px-3 text-sm text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)] disabled:opacity-60"
                      >
                        <option value="">Select {field.label.toLowerCase()}</option>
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
                      </select>
                    )}
                    {field.description ? (
                      <span className="block text-xs leading-5 text-[var(--vms-ink-muted)]">{field.description}</span>
                    ) : null}
                  </label>
                )}
                {field.type === "remote_select" ? (
                  <Button
                    type="button"
                    variant="ghost"
                    className="min-h-11"
                    disabled={disabled || runAction.isPending}
                    onClick={() => void loadOptions(field)}
                    leftNode={<ListRestart className="h-4 w-4" aria-hidden="true" />}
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
            title={isSuccessful(result.result) ? "Action completed" : "Provider response"}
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
              The selected values are in the credential form. Save credentials to apply them.
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

export function IntegrationActionsPanel({
  integrationId,
  enabled,
  configured,
  verificationPending,
  onVerifySavedCredentials,
  onCredentialUpdate,
}: IntegrationActionsPanelProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [credentialsValid, setCredentialsValid] = useState(false);
  const [activeActionKey, setActiveActionKey] = useState<string | null>(null);
  const actions = useIntegrationAdminActions(
    integrationId,
    isOpen && credentialsValid && enabled && configured,
  );
  const canOpen = enabled && configured;

  useEffect(() => {
    if (!actions.data?.length) return;
    if (!activeActionKey || !actions.data.some((action) => action.key === activeActionKey)) {
      setActiveActionKey(actions.data[0].key);
    }
  }, [actions.data, activeActionKey]);

  const openActions = async () => {
    if (!canOpen || verificationPending) return;
    setCredentialsValid(false);
    try {
      if (!(await onVerifySavedCredentials())) return;
      setCredentialsValid(true);
      setIsOpen(true);
    } catch {
      // The integration form owns and displays this verification error.
    }
  };

  const activeAction = actions.data?.find((action) => action.key === activeActionKey);
  const closeActions = () => {
    setIsOpen(false);
    setCredentialsValid(false);
    setActiveActionKey(null);
  };

  return (
    <div className="mt-5 border-t border-[var(--vms-line)] pt-5">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="secondary"
          className="min-h-11"
          disabled={!canOpen || verificationPending}
          isLoading={verificationPending}
          onClick={() => void openActions()}
          leftNode={<Settings2 className="h-4 w-4" aria-hidden="true" />}
        >
          Provider setup actions
        </Button>
        {!canOpen ? (
          <span className="text-sm text-[var(--vms-ink-muted)]">
            Enable the integration and save its credentials to use provider actions.
          </span>
        ) : null}
      </div>
      <Modal
        isOpen={isOpen}
        onClose={closeActions}
        title="Provider setup actions"
        description="Choose an action to manage this integration with its provider."
        size="lg"
      >
        {actions.isPending ? (
          <p className="text-sm text-[var(--vms-ink-muted)]" role="status">
            Loading provider actions…
          </p>
        ) : actions.isError ? (
          <InlineAlert tone="danger" title="Integration actions could not be loaded">
            {parseApiError(actions.error).message}
          </InlineAlert>
        ) : !actions.data?.length ? (
          <p className="text-sm text-[var(--vms-ink-muted)]">
            This integration does not provide setup actions.
          </p>
        ) : (
          <>
            <div
              className="flex gap-2 overflow-x-auto border-b border-[var(--vms-line)]"
              role="tablist"
              aria-label="Provider setup actions"
            >
              {actions.data.map((action) => (
                <button
                  key={action.key}
                  type="button"
                  role="tab"
                  id={`integration-action-tab-${action.key}`}
                  aria-selected={activeActionKey === action.key}
                  aria-controls={`integration-action-panel-${action.key}`}
                  onClick={() => setActiveActionKey(action.key)}
                  className={`min-h-11 shrink-0 border-b-2 px-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)] ${
                    activeActionKey === action.key
                      ? "border-[var(--vms-accent)] text-[var(--vms-ink)]"
                      : "border-transparent text-[var(--vms-ink-muted)] hover:text-[var(--vms-ink)]"
                  }`}
                >
                  {action.label}
                </button>
              ))}
            </div>
            {activeAction ? (
              <div
                className="pt-5"
                role="tabpanel"
                id={`integration-action-panel-${activeAction.key}`}
                aria-labelledby={`integration-action-tab-${activeAction.key}`}
              >
                <ActionCard
                  action={activeAction}
                  integrationId={integrationId}
                  disabled={!enabled || !configured || !credentialsValid}
                  onCredentialUpdate={onCredentialUpdate}
                  onBindingsApplied={closeActions}
                />
              </div>
            ) : null}
          </>
        )}
      </Modal>
    </div>
  );
}
