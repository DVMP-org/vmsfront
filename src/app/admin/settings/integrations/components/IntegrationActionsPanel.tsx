"use client";

import { useEffect, useState } from "react";
import { Settings2 } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Modal } from "@/components/ui/Modal";
import { parseApiError } from "@/lib/error-utils";
import { useIntegrationAdminActions } from "@/hooks/use-integrations";
import { IntegrationActionCard } from "./IntegrationActionCard";
import { WhatsAppTemplatesPanel } from "./WhatsAppTemplatesPanel";

interface IntegrationActionsPanelProps {
  integrationId: string;
  enabled: boolean;
  configured: boolean;
  verificationPending: boolean;
  onVerifySavedCredentials: () => Promise<boolean>;
  onCredentialUpdate: (key: string, value: string) => void;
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
    if (
      !activeActionKey ||
      !actions.data.some((action) => action.key === activeActionKey)
    ) {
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

  const activeAction = actions.data?.find(
    (action) => action.key === activeActionKey,
  );
  const isWhatsApp = Boolean(
    actions.data?.some((action) =>
      action.key.startsWith("whatsapp.templates."),
    ),
  );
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
            Enable the integration and save its credentials to use provider
            actions.
          </span>
        ) : null}
      </div>
      <Modal
        isOpen={isOpen}
        onClose={closeActions}
        title={isWhatsApp ? "WhatsApp templates" : "Provider setup actions"}
        description={
          isWhatsApp
            ? "Review template content and status, or create a template for Meta review."
            : "Choose an action to manage this integration with its provider."
        }
        size="xl"
      >
        {actions.isPending ? (
          <p className="text-sm text-[var(--vms-ink-muted)]" role="status">
            Loading provider actions…
          </p>
        ) : actions.isError ? (
          <InlineAlert
            tone="danger"
            title="Integration actions could not be loaded"
          >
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
                {activeAction.key === "whatsapp.templates.list" ? (
                  <WhatsAppTemplatesPanel
                    integrationId={integrationId}
                    disabled={!enabled || !configured || !credentialsValid}
                  />
                ) : (
                  <IntegrationActionCard
                    action={activeAction}
                    integrationId={integrationId}
                    disabled={!enabled || !configured || !credentialsValid}
                    onCredentialUpdate={onCredentialUpdate}
                    onBindingsApplied={closeActions}
                  />
                )}
              </div>
            ) : null}
          </>
        )}
      </Modal>
    </div>
  );
}
