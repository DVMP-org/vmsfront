"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { integrationService } from "@/services/integration-service";
import {
  CredentialFormValues,
  IntegrationCredentials,
  PaymentEndpointOverrides,
  INTEGRATION_TYPE_LABELS,
  INTEGRATION_CAPABILITY_LABELS,
} from "@/types/integration";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/Card";
import {
  CredentialFormRenderer,
  IntegrationActionsPanel,
  IntegrationStatusToggle,
  IntegrationTypeBadge,
  IntegrationTypeIcon,
} from "@/app/admin/settings/integrations/components";
import {
  ArrowLeft,
  ExternalLink,
  FileText,
  Save,
  RefreshCw,
  CheckCircle2,
  Copy,
  AlertCircle,
  CreditCard,
  Loader2,
  Settings,
  Info,
  Zap,
} from "lucide-react";
import {
  useDisableIntegration,
  useEnableIntegration,
  useIntegration,
  usePaymentGatewaySelection,
  useSelectPaymentGateway,
  useUpdateIntegrationCredentials,
} from "@/hooks/use-integrations";
import { formatDate, formatDateTime } from "@/lib/datetime";
import { parseApiError } from "@/lib/error-utils";
import { API_URL } from "@/lib/api-client";
import { Input } from "@/components/ui/Input";
import { humanize } from "@/lib/strings";

export default function IntegrationDetailsPage() {
  const params = useParams();
  const pathname = usePathname();
  const integrationId = params?.id as string;
  const listPath = pathname?.startsWith("/organization")
    ? "/organization/integrations"
    : "/admin/integrations";
  const scopeLabel = pathname?.startsWith("/organization")
    ? "Organization integrations"
    : "Site integrations";

  const [credentialValues, setCredentialValues] =
    useState<CredentialFormValues>({});
  const [dirtyKeys, setDirtyKeys] = useState<Set<string>>(new Set());
  const [hasChanges, setHasChanges] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [updateFormError, setUpdateFormError] = useState<string | null>(null);
  const [copiedPaymentUrl, setCopiedPaymentUrl] = useState<string | null>(null);
  const [paymentEndpoints, setPaymentEndpoints] =
    useState<PaymentEndpointOverrides>({});
  const [endpointDirty, setEndpointDirty] = useState(false);
  const hasChangesRef = useRef(false);
  const loadedIntegrationIdRef = useRef(integrationId);

  // Fetch integration details
  const {
    data: integrationData,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useIntegration(integrationId);

  const integration = integrationData;
  const paymentApiBase = (() => {
    try {
      return new URL(API_URL).origin;
    } catch {
      return API_URL.replace(/\/+$/, "");
    }
  })();
  const providerSlug = (integration?.name ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const paymentUrls: Array<{
    key: keyof PaymentEndpointOverrides;
    label: string;
    value: string;
    description: string;
  }> =
    integration?.provider === "payment"
      ? [
          {
            key: "callback_url",
            label: "Callback URL",
            value: `${paymentApiBase}/payment/callback`,
            description:
              "Where the provider returns the payer. Leave blank to use the generated API callback.",
          },
          {
            key: "webhook_url",
            label: "Webhook URL",
            value: `${paymentApiBase}/payment/webhook/${providerSlug}`,
            description:
              "The public endpoint you register with the provider. Leave blank to use the generated API webhook.",
          },
        ]
      : [];
  const effectivePaymentUrl = (
    key: keyof PaymentEndpointOverrides,
    fallback: string,
  ) => paymentEndpoints[key]?.trim() || fallback;
  const copyPaymentUrl = async (
    key: keyof PaymentEndpointOverrides,
    value: string,
  ) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedPaymentUrl(key);
      toast.success(
        `${key === "callback_url" ? "Callback" : "Webhook"} URL copied`,
      );
      window.setTimeout(() => setCopiedPaymentUrl(null), 1800);
    } catch {
      toast.error("Could not copy URL");
    }
  };
  const configuredKeys = useMemo(
    () => new Set(integration?.configured_credentials ?? []),
    [integration?.configured_credentials],
  );

  // Prefill what the API can safely return: stored non-secret values plus
  // catalog defaults. Saved secrets stay masked until replaced.
  useEffect(() => {
    if (loadedIntegrationIdRef.current !== integrationId) {
      loadedIntegrationIdRef.current = integrationId;
      hasChangesRef.current = false;
      setHasChanges(false);
      setDirtyKeys(new Set());
      setErrors({});
    }
    if (!integration || hasChangesRef.current) return;
    setPaymentEndpoints({
      callback_url: integration.payment_endpoints?.callback_url ?? "",
      webhook_url: integration.payment_endpoints?.webhook_url ?? "",
    });
    setEndpointDirty(false);
    if (!integration.config?.credentials) return;
    const prefilled: CredentialFormValues = {};
    Object.entries(integration.config.credentials).forEach(([key, field]) => {
      if (field.value !== undefined && field.value !== null) {
        prefilled[key] = field.value;
      }
    });
    Object.entries(integration.credential_values ?? {}).forEach(
      ([key, value]) => {
        prefilled[key] = value;
      },
    );
    setCredentialValues(prefilled);
    setDirtyKeys(new Set());
    hasChangesRef.current = false;
    setHasChanges(false);
  }, [integration, integrationId]);

  // Enable mutation
  const enableMutation = useEnableIntegration();
  // Disable mutation
  const disableMutation = useDisableIntegration();
  // Organization payment gateway selection
  const paymentSelection = usePaymentGatewaySelection();
  const selectPaymentGateway = useSelectPaymentGateway();
  // Update integration mutation
  const updateMutation = useUpdateIntegrationCredentials(integrationId);

  // Health check mutation
  const healthCheckMutation = useMutation({
    mutationFn: async (savedCredentialsOnly: boolean) => {
      if (!integration) throw new Error("Integration not found");
      const credentials = savedCredentialsOnly
        ? {}
        : Object.fromEntries(
            Array.from(dirtyKeys)
              .filter((key) => credentialValues[key] !== undefined)
              .map((key) => [key, { value: credentialValues[key] }]),
          );
      return integrationService.testCredentials(integration.name, credentials);
    },
  });

  const verifySavedCredentials = async () => {
    const response = await healthCheckMutation.mutateAsync(true);
    return response.data.is_healthy;
  };

  const handlePaymentEndpointChange = (
    key: keyof PaymentEndpointOverrides,
    value: string,
  ) => {
    setPaymentEndpoints((prev) => ({ ...prev, [key]: value }));
    setEndpointDirty(true);
    hasChangesRef.current = true;
    setHasChanges(true);
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
    setUpdateFormError(null);
    if (updateMutation.isError) updateMutation.reset();
  };

  const handleCredentialChange = (
    key: string,
    value: string | number | boolean,
  ) => {
    healthCheckMutation.reset();
    setCredentialValues((prev) => ({ ...prev, [key]: value }));
    setDirtyKeys((prev) => new Set(prev).add(key));
    hasChangesRef.current = true;
    setHasChanges(true);
    // Clear error for this field
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
    setUpdateFormError(null);
    if (updateMutation.isError) updateMutation.reset();
  };

  const validateCredentials = (): boolean => {
    const newErrors: Record<string, string> = {};
    Object.entries(integration?.config?.credentials ?? {}).forEach(
      ([key, field]) => {
        const isRequired = field.required !== false;
        const value = credentialValues[key];

        // Check required fields
        if (
          isRequired &&
          !configuredKeys.has(key) &&
          (value === undefined || value === "" || value === null)
        ) {
          newErrors[key] = "This field is required";
        }
        // Validate email format (if value exists)
        else if (field.type === "email" && value) {
          const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
          if (!emailRegex.test(String(value))) {
            newErrors[key] = "Please enter a valid email address";
          }
        }
        // Validate URL format (if value exists)
        else if (field.type === "url" && value) {
          try {
            new URL(String(value));
          } catch {
            newErrors[key] = "Please enter a valid URL";
          }
        }
      },
    );

    for (const { key, label } of paymentUrls) {
      const value = (paymentEndpoints[key] ?? "").trim();
      if (!value) continue;
      try {
        const parsed = new URL(value);
        if (!["http:", "https:"].includes(parsed.protocol)) {
          throw new Error("invalid protocol");
        }
      } catch {
        newErrors[key] = `${label} must be a valid http(s) URL`;
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSaveCredentials = () => {
    setUpdateFormError(null);
    if (!validateCredentials()) return;

    const updatedCredentials: IntegrationCredentials = {};

    if (integration?.config?.credentials) {
      Object.entries(integration.config.credentials).forEach(([key, field]) => {
        if (!dirtyKeys.has(key)) return;
        updatedCredentials[key] = {
          ...field,
          value: credentialValues[key],
        };
      });
    }

    if (Object.keys(updatedCredentials).length === 0 && !endpointDirty) {
      hasChangesRef.current = false;
      setHasChanges(false);
      return;
    }

    updateMutation.mutate(
      {
        credentials: updatedCredentials,
        payment_endpoints: endpointDirty ? paymentEndpoints : undefined,
      },
      {
        onSuccess: () => {
          hasChangesRef.current = false;
          setHasChanges(false);
          setDirtyKeys(new Set());
          setEndpointDirty(false);
          setErrors({});
          setUpdateFormError(null);
        },
        onError: (error: unknown) => {
          const parsed = parseApiError(error);
          const credentialKeys = new Set(
            Object.keys(integration?.config?.credentials ?? {}),
          );
          const endpointKeys = new Set<string>(
            paymentUrls.map((endpoint) => endpoint.key),
          );
          const nextErrors: Record<string, string> = {};
          let hasUnmapped = false;
          for (const [field, message] of Object.entries(parsed.fieldErrors)) {
            const credentialKey = field.startsWith("credentials.")
              ? field.slice("credentials.".length)
              : null;
            const endpointKey = field.startsWith("payment_endpoints.")
              ? field.slice("payment_endpoints.".length)
              : null;
            if (credentialKey && credentialKeys.has(credentialKey)) {
              nextErrors[credentialKey] = message;
            } else if (endpointKey && endpointKeys.has(endpointKey)) {
              nextErrors[endpointKey] = message;
            } else if (
              credentialKeys.has(field) ||
              endpointKeys.has(field as keyof PaymentEndpointOverrides)
            ) {
              nextErrors[field] = message;
            } else {
              hasUnmapped = true;
            }
          }
          setErrors((current) => ({ ...current, ...nextErrors }));
          setUpdateFormError(
            Object.keys(parsed.fieldErrors).length === 0 || hasUnmapped
              ? parsed.message
              : null,
          );
        },
      },
    );
  };

  const handleToggle = () => {
    if (!integration) return;

    // Setup and enablement are deliberately independent: an operator may enable
    // the provider first and fill its credentials in after, or the other way
    // round. Refusing enable here would make the supported order unreachable.
    if (integration.enabled) {
      disableMutation.mutate(integration.name);
    } else {
      enableMutation.mutate(integration.name);
    }
  };

  const isToggling = enableMutation.isPending || disableMutation.isPending;

  if (isLoading) {
    return (
      <main className="space-y-6" aria-busy="true">
        <PageHeader
          eyebrow={scopeLabel}
          title="Integration"
          description="Loading integration details…"
          breadcrumbs={
            <Link
              href={listPath}
              className="mb-3 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-[var(--vms-ink-muted)] hover:text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Integrations
            </Link>
          }
        />
        <span className="sr-only" role="status">
          Loading integration details
        </span>
        <Skeleton className="h-36 w-full" />
        <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
          <Skeleton className="h-[30rem] w-full" />
          <Skeleton className="h-56 w-full" />
        </div>
      </main>
    );
  }

  if (!integration) {
    return (
      <div className="space-y-4">
        <PageHeader
          eyebrow={scopeLabel}
          title="Integration details"
          breadcrumbs={
            <Link
              href={listPath}
              className="mb-3 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-[var(--vms-ink-muted)] hover:text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Integrations
            </Link>
          }
        />
        <div className="flex flex-col items-center justify-center py-12 text-center">
          {isError ? (
            <InlineAlert
              tone="danger"
              title="Integration details could not be loaded"
              className="max-w-lg text-left"
              action={
                <Button
                  variant="outline"
                  size="sm"
                  className="min-h-11"
                  isLoading={isFetching}
                  onClick={() => void refetch()}
                >
                  Retry
                </Button>
              }
            >
              {parseApiError(error).message}
            </InlineAlert>
          ) : (
            <>
              <AlertCircle className="mb-3 h-10 w-10 text-[var(--vms-ink-muted)]" />
              <h2 className="text-lg font-semibold text-[var(--vms-ink)]">
                Integration not found
              </h2>
              <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
                This integration may have been removed or is unavailable to your
                account.
              </p>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <main className="space-y-6 pb-8 text-[var(--vms-ink)]">
      {isError ? (
        <InlineAlert
          tone="warning"
          title="Showing the last loaded integration details"
          action={
            <Button
              variant="outline"
              size="sm"
              className="min-h-11"
              isLoading={isFetching}
              onClick={() => void refetch()}
            >
              Retry
            </Button>
          }
        >
          The latest refresh failed. Current values and unsaved credential edits
          are preserved.
        </InlineAlert>
      ) : null}
      <PageHeader
        eyebrow={scopeLabel}
        title={
          <span className="flex min-w-0 items-center gap-3">
            <IntegrationTypeIcon
              type={integration.provider}
              logoUrl={integration.logo_url}
              className="h-10 w-10 shrink-0"
            />
            <span className="break-words">{humanize(integration.name)}</span>
          </span>
        }
        description={integration.config?.description}
        breadcrumbs={
          <Link
            href={listPath}
            className="mb-3 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-[var(--vms-ink-muted)] transition-colors hover:text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Integrations
          </Link>
        }
        metadata={
          <div className="flex flex-wrap items-center gap-2">
            <IntegrationTypeBadge type={integration.provider} />
            {integration.version ? (
              <Badge variant="neutral">Version {integration.version}</Badge>
            ) : null}
            <Badge variant={integration.configured ? "success" : "warning"}>
              {integration.configured ? "Configured" : "Needs setup"}
            </Badge>
          </div>
        }
        secondaryActions={
          <div className="flex items-center gap-3 rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-[var(--vms-surface)] px-3 py-2">
            <span className="text-xs font-semibold text-[var(--vms-ink-muted)]">
              Integration status
            </span>
            <IntegrationStatusToggle
              enabled={integration.enabled}
              onToggle={handleToggle}
              disabled={isToggling}
              showLabel
              size="md"
            />
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        {integration.config?.website_url ? (
          <a
            href={integration.config.website_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-10 items-center gap-1.5 text-xs font-medium text-[var(--vms-ink-muted)] transition-colors hover:text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            Provider website
          </a>
        ) : null}
        {integration.config?.docs_url ? (
          <a
            href={integration.config.docs_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-10 items-center gap-1.5 text-xs font-medium text-[var(--vms-ink-muted)] transition-colors hover:text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            Provider documentation
          </a>
        ) : null}
      </div>

      {/* Content Grid */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
        {/* Main Content - Credentials Form */}
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader className="pb-4 border-b border-[var(--vms-line)]">
              <div className="flex items-center gap-2">
                <Settings className="h-4 w-4 text-[var(--vms-ink-muted)]" />
                <CardTitle className="text-base">
                  Credentials Configuration
                </CardTitle>
              </div>
              <CardDescription>
                {configuredKeys.size
                  ? `${configuredKeys.size} credential${
                      configuredKeys.size === 1 ? "" : "s"
                    } saved. Saved secrets are never displayed — enter a new value to replace one.`
                  : "Configure the credentials required for this integration."}
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4">
              <CredentialFormRenderer
                credentials={integration?.config?.credentials}
                values={credentialValues}
                onChange={handleCredentialChange}
                configuredKeys={Array.from(configuredKeys)}
                errors={errors}
                disabled={updateMutation.isPending}
              />

              <IntegrationActionsPanel
                integrationId={integrationId}
                enabled={integration.enabled}
                configured={integration.configured}
                verificationPending={healthCheckMutation.isPending}
                onVerifySavedCredentials={verifySavedCredentials}
                onCredentialUpdate={handleCredentialChange}
              />

              {paymentUrls.length > 0 ? (
                <div className="mt-5 grid gap-4">
                  {paymentUrls.map(({ key, label, value, description }) => {
                    const effective = effectivePaymentUrl(key, value);
                    return (
                      <Input
                        key={key}
                        label={label}
                        value={paymentEndpoints[key] ?? ""}
                        placeholder={value}
                        onChange={(event) =>
                          handlePaymentEndpointChange(key, event.target.value)
                        }
                        error={errors[key]}
                        description={description}
                        rightNode={
                          <button
                            type="button"
                            onClick={() => void copyPaymentUrl(key, effective)}
                            aria-label={`Copy ${label}`}
                            title={`Copy ${label}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-md text-[var(--vms-ink-muted)] hover:bg-[var(--vms-surface-subtle)] hover:text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                          >
                            {copiedPaymentUrl === key ? (
                              <CheckCircle2
                                className="h-4 w-4"
                                aria-hidden="true"
                              />
                            ) : (
                              <Copy className="h-4 w-4" aria-hidden="true" />
                            )}
                          </button>
                        }
                      />
                    );
                  })}
                </div>
              ) : null}

              {integration.provider === "payment" ? (
                <InlineAlert
                  className="mt-5"
                  tone="info"
                  title="How payment returns and webhooks work"
                >
                  <ul className="list-disc space-y-1 pl-5">
                    <li>
                      <strong>Callback URL:</strong> Sent to the provider when a
                      payment is initialized. Leave it blank to use the
                      generated API callback, or set a URL when a custom
                      confirmation page should receive the payer.
                    </li>
                    <li>
                      <strong>Webhook URL:</strong> The public address you
                      register with the provider. Leave it blank to use the
                      generated API webhook; the backend still verifies every
                      signed event at its own route.
                    </li>
                    <li>
                      <strong>Payment authority:</strong> Only a valid signed
                      webhook with matching payment details can mark a payment
                      successful or credit a wallet. The confirmation page reads
                      the transaction after that update.
                    </li>
                  </ul>
                </InlineAlert>
              ) : null}

              {/* Save Button */}
              {healthCheckMutation.isSuccess ? (
                <InlineAlert
                  className="mt-5"
                  tone={
                    healthCheckMutation.data.data.is_healthy
                      ? "success"
                      : "warning"
                  }
                  title={
                    healthCheckMutation.data.data.is_healthy
                      ? "Credentials verified"
                      : "Credentials need attention"
                  }
                >
                  {healthCheckMutation.data.data.detail ||
                    (healthCheckMutation.data.data.is_healthy
                      ? "The provider accepted the credentials."
                      : "The provider could not verify the credentials.")}
                </InlineAlert>
              ) : null}
              {healthCheckMutation.isError ? (
                <InlineAlert
                  className="mt-5"
                  tone="danger"
                  title="Credential check failed"
                >
                  {parseApiError(healthCheckMutation.error).message}
                </InlineAlert>
              ) : null}

              {updateFormError ? (
                <InlineAlert
                  className="mt-5"
                  tone="danger"
                  title="Integration could not be updated"
                  onDismiss={() => setUpdateFormError(null)}
                >
                  {updateFormError}
                </InlineAlert>
              ) : null}

              <div className="mt-6 flex flex-col-reverse justify-between gap-3 border-t border-[var(--vms-line)] pt-4 sm:flex-row sm:items-center">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => healthCheckMutation.mutate(false)}
                  disabled={
                    healthCheckMutation.isPending || updateMutation.isPending
                  }
                  leftNode={
                    healthCheckMutation.isPending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )
                  }
                >
                  Test credential values
                </Button>

                <Button
                  onClick={handleSaveCredentials}
                  disabled={
                    (!hasChanges && !endpointDirty) || updateMutation.isPending
                  }
                  isLoading={updateMutation.isPending}
                  leftNode={<Save className="h-3.5 w-3.5" />}
                >
                  Save changes
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Integration Info */}
          <Card>
            <CardHeader className="pb-3 mb-2 border-b border-[var(--vms-line)]">
              <div className="flex items-center gap-2">
                <Info className="h-4 w-4 text-[var(--vms-ink-muted)]" />
                <CardTitle className="text-base">Details</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div>
                <p className="text-xs text-[var(--vms-ink-muted)] uppercase tracking-wide mb-1">
                  Type
                </p>
                <p className="text-sm font-medium">
                  {INTEGRATION_TYPE_LABELS[integration.provider]}
                </p>
              </div>

              {integration.last_synced_at && (
                <div>
                  <p className="text-xs text-[var(--vms-ink-muted)] uppercase tracking-wide mb-1">
                    Last Synced
                  </p>
                  <p className="text-sm">
                    {formatDateTime(integration.last_synced_at)}
                  </p>
                </div>
              )}

              {integration.created_at && (
                <div>
                  <p className="text-xs text-[var(--vms-ink-muted)] uppercase tracking-wide mb-1">
                    Added
                  </p>
                  <p className="text-sm">
                    {formatDate(integration.created_at)}
                  </p>
                </div>
              )}

              {integration.updated_at && (
                <div>
                  <p className="text-xs text-[var(--vms-ink-muted)] uppercase tracking-wide mb-1">
                    Last Updated
                  </p>
                  <p className="text-sm">
                    {formatDate(integration.updated_at)}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Charge payment selection */}
          {integration.provider === "payment" ? (
            <Card>
              <CardHeader className="pb-3 border-b border-[var(--vms-line)]">
                <div className="flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-[var(--vms-ink-muted)]" />
                  <CardTitle className="text-base">Charge payments</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="pt-4 space-y-3">
                <p className="text-xs leading-5 text-[var(--vms-ink-muted)]">
                  The selected payment integration collects charge payments for
                  this organization.
                </p>
                {paymentSelection.isError && !paymentSelection.data ? (
                  <InlineAlert
                    tone="danger"
                    title="Charge payment selection is unavailable"
                    action={
                      <Button
                        variant="outline"
                        size="sm"
                        className="min-h-11"
                        isLoading={paymentSelection.isFetching}
                        onClick={() => void paymentSelection.refetch()}
                      >
                        Retry
                      </Button>
                    }
                  >
                    Retry before changing the selected provider.
                  </InlineAlert>
                ) : paymentSelection.isLoading ? (
                  <div className="h-8 animate-pulse motion-reduce:animate-none rounded bg-[var(--vms-surface-subtle)]" />
                ) : paymentSelection.data?.integration_id === integration.id ? (
                  <Badge variant="success">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Active for charges
                  </Badge>
                ) : (
                  <>
                    {paymentSelection.data ? (
                      <p className="text-xs text-[var(--vms-ink-muted)]">
                        Current: {paymentSelection.data.name}
                      </p>
                    ) : null}
                    <Button
                      className="w-full"
                      size="sm"
                      onClick={() =>
                        selectPaymentGateway.mutate(integration.id)
                      }
                      disabled={
                        !integration.enabled ||
                        !integration.configured ||
                        selectPaymentGateway.isPending
                      }
                      isLoading={selectPaymentGateway.isPending}
                    >
                      Use for charge payments
                    </Button>
                    {!integration.enabled || !integration.configured ? (
                      <p className="text-xs text-[var(--vms-warning)]">
                        Enable and configure this integration before selecting
                        it for charge payments.
                      </p>
                    ) : null}
                  </>
                )}
                {paymentSelection.isError && paymentSelection.data ? (
                  <InlineAlert
                    tone="warning"
                    title="Showing the last saved payment selection"
                    action={
                      <Button
                        variant="outline"
                        size="sm"
                        className="min-h-11"
                        isLoading={paymentSelection.isFetching}
                        onClick={() => void paymentSelection.refetch()}
                      >
                        Retry
                      </Button>
                    }
                  >
                    Refresh failed. The stored selection is still shown.
                  </InlineAlert>
                ) : null}
              </CardContent>
            </Card>
          ) : null}

          {/* Capabilities */}
          {integration?.capabilities &&
            integration?.capabilities.length > 0 && (
              <Card>
                <CardHeader className="pb-3 mb-2 border-b border-[var(--vms-line)]">
                  <div className="flex items-center gap-2">
                    <Zap className="h-4 w-4 text-[var(--vms-ink-muted)]" />
                    <CardTitle className="text-base">Capabilities</CardTitle>
                  </div>
                </CardHeader>
                <CardContent className="pt-4">
                  <ul className="space-y-2">
                    {integration?.capabilities?.map((capability) => (
                      <li
                        key={capability}
                        className="flex items-center gap-2 text-sm text-[var(--vms-ink-muted)]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 text-[var(--vms-success)]" />
                        {INTEGRATION_CAPABILITY_LABELS[capability] ||
                          capability}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}
        </div>
      </div>
    </main>
  );
}
