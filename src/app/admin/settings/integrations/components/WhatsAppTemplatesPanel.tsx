"use client";

import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { useRunIntegrationAdminAction } from "@/hooks/use-integrations";
import { parseApiError } from "@/lib/error-utils";
import { titleCase } from "@/lib/strings";

interface WhatsAppTemplate {
  id: string;
  name: string;
  displayName: string;
  language: string;
  status: string;
  category?: string | null;
  body: string;
  components: Array<{
    type: string;
    format: string | null;
    text: string | null;
    buttons: Array<{ type: string; text: string }>;
  }>;
}

export function WhatsAppTemplatesPanel({
  integrationId,
  disabled,
}: {
  integrationId: string;
  disabled: boolean;
}) {
  const runAction = useRunIntegrationAdminAction(integrationId);
  const [templates, setTemplates] = useState<WhatsAppTemplate[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadTemplates = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await runAction.mutateAsync({
        actionKey: "whatsapp.templates.list",
        input: {},
      });
      if (response.result.success !== true) {
        throw new Error(
          typeof response.result.error === "string"
            ? response.result.error
            : "WhatsApp templates could not be loaded.",
        );
      }
      const rows = response.result.templates;
      if (!Array.isArray(rows)) {
        throw new Error("WhatsApp did not return a template list.");
      }
      const nextTemplates = rows.flatMap((row) => {
        if (!row || typeof row !== "object") return [];
        const value = row as Record<string, unknown>;
        if (
          typeof value.id !== "string" ||
          typeof value.name !== "string" ||
          typeof value.language !== "string" ||
          typeof value.status !== "string"
        ) {
          return [];
        }
        const displayName =
          typeof value.display_name === "string"
            ? value.display_name
            : titleCase(value.name.replace(/^enfold_(?:v\d+_)?/i, ""));
        return [
          {
            id: value.id,
            name: value.name,
            displayName,
            language: value.language,
            status: value.status,
            category:
              typeof value.category === "string" ? value.category : null,
            body: typeof value.body === "string" ? value.body : "",
            components: Array.isArray(value.components)
              ? value.components.flatMap((component) => {
                  if (!component || typeof component !== "object") return [];
                  const item = component as Record<string, unknown>;
                  return [
                    {
                      type:
                        typeof item.type === "string" ? item.type : "CONTENT",
                      format:
                        typeof item.format === "string" ? item.format : null,
                      text: typeof item.text === "string" ? item.text : null,
                      buttons: Array.isArray(item.buttons)
                        ? item.buttons.flatMap((button) => {
                            if (!button || typeof button !== "object")
                              return [];
                            const value = button as Record<string, unknown>;
                            return [
                              {
                                type:
                                  typeof value.type === "string"
                                    ? value.type
                                    : "BUTTON",
                                text:
                                  typeof value.text === "string"
                                    ? value.text
                                    : "",
                              },
                            ];
                          })
                        : [],
                    },
                  ];
                })
              : [],
          },
        ];
      });
      setTemplates(nextTemplates);
      setSelectedId((current) =>
        nextTemplates.some((template) => template.id === current)
          ? current
          : (nextTemplates[0]?.id ?? null),
      );
    } catch (loadError) {
      setError(parseApiError(loadError).message);
    } finally {
      setIsLoading(false);
    }
  }, [runAction.mutateAsync]);

  useEffect(() => {
    if (!disabled) void loadTemplates();
  }, [disabled, loadTemplates]);

  const selectedTemplate = templates.find(
    (template) => template.id === selectedId,
  );

  if (isLoading) {
    return (
      <p className="text-sm text-[var(--vms-ink-muted)]" role="status">
        Loading WhatsApp templates…
      </p>
    );
  }
  if (error) {
    return (
      <div className="space-y-3">
        <InlineAlert tone="danger" title="Templates could not be loaded">
          {error}
        </InlineAlert>
        <Button
          type="button"
          variant="secondary"
          className="min-h-11"
          disabled={disabled || runAction.isPending}
          onClick={() => void loadTemplates()}
        >
          Try again
        </Button>
      </div>
    );
  }
  if (!templates.length) {
    return (
      <p className="text-sm text-[var(--vms-ink-muted)]">
        No templates were returned for this WhatsApp Business Account.
      </p>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-[minmax(13rem,0.8fr)_minmax(0,1.2fr)]">
      <div>
        <h3 className="mb-2 text-sm font-semibold text-[var(--vms-ink)]">
          Message templates
        </h3>
        <ul
          className="divide-y divide-[var(--vms-line)] rounded-md border border-[var(--vms-line)]"
          aria-label="WhatsApp templates"
        >
          {templates.map((template) => (
            <li key={template.id}>
              <button
                type="button"
                aria-current={
                  selectedTemplate?.id === template.id ? "true" : undefined
                }
                onClick={() => setSelectedId(template.id)}
                className={`min-h-14 w-full px-3 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--vms-focus)] ${
                  selectedTemplate?.id === template.id
                    ? "bg-[var(--vms-surface-subtle)]"
                    : "hover:bg-[var(--vms-surface-subtle)]"
                }`}
              >
                <span className="block truncate text-sm font-medium text-[var(--vms-ink)]">
                  {template.displayName}
                </span>
                <span className="mt-1 block text-xs text-[var(--vms-ink-muted)]">
                  {template.language} · {template.status}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      {selectedTemplate ? (
        <section
          aria-live="polite"
          className="min-w-0 rounded-md border border-[var(--vms-line)] p-4"
        >
          <h3 className="break-words text-sm font-semibold text-[var(--vms-ink)]">
            {selectedTemplate.displayName}
          </h3>
          <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
            {selectedTemplate.language}
            {selectedTemplate.category
              ? ` · ${selectedTemplate.category}`
              : ""}{" "}
            · {selectedTemplate.status}
          </p>
          <h4 className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wide text-[var(--vms-ink-muted)]">
            Template content
          </h4>
          <div className="space-y-3">
            {(selectedTemplate.components.length
              ? selectedTemplate.components
              : selectedTemplate.body
                ? [
                    {
                      type: "BODY",
                      format: null,
                      text: selectedTemplate.body,
                      buttons: [],
                    },
                  ]
                : []
            ).map((component, index) => (
              <section
                key={`${component.type}-${index}`}
                className="rounded-md bg-[var(--vms-surface-subtle)] p-3"
              >
                <h5 className="mb-1 text-xs font-semibold text-[var(--vms-ink-muted)]">
                  {component.type}
                  {component.format ? ` · ${component.format}` : ""}
                </h5>
                {component.text ? (
                  <p className="whitespace-pre-wrap break-words text-sm leading-6 text-[var(--vms-ink)]">
                    {component.text}
                  </p>
                ) : null}
                {component.buttons.length ? (
                  <ul className="mt-2 space-y-1 text-sm text-[var(--vms-ink)]">
                    {component.buttons.map((button, buttonIndex) => (
                      <li key={`${button.type}-${buttonIndex}`}>
                        {button.type}: {button.text}
                      </li>
                    ))}
                  </ul>
                ) : null}
                {!component.text && !component.buttons.length ? (
                  <p className="text-sm text-[var(--vms-ink-muted)]">
                    {component.format
                      ? `${component.format} media header`
                      : "No text content in this component."}
                  </p>
                ) : null}
              </section>
            ))}
            {!selectedTemplate.components.length && !selectedTemplate.body ? (
              <p className="rounded-md bg-[var(--vms-surface-subtle)] p-3 text-sm text-[var(--vms-ink-muted)]">
                Meta did not return template content.
              </p>
            ) : null}
          </div>
        </section>
      ) : null}
    </div>
  );
}
