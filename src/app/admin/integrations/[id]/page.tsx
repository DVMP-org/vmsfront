"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { integrationService } from "@/services/integration-service";
import {
  Integration,
  CredentialFormValues,
  IntegrationCredentials,
  INTEGRATION_TYPE_LABELS,
  INTEGRATION_CAPABILITY_LABELS,
} from "@/types/integration";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { InlineAlert } from "@/components/ui/InlineAlert";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/Card";
import {
  CredentialFormRenderer,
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

export default function IntegrationDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const pathname = usePathname();
  const integrationId = params?.id as string;
  const listPath = pathname?.startsWith("/organization")
    ? "/organization/integrations"
    : "/admin/integrations";

  const [credentialValues, setCredentialValues] =
    useState<CredentialFormValues>({});
  const [dirtyKeys, setDirtyKeys] = useState<Set<string>>(new Set());
  const [hasChanges, setHasChanges] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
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
    if (!integration?.config?.credentials || hasChangesRef.current) return;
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
    mutationFn: async () => {
      if (!integration) throw new Error("Integration not found");
      return integrationService.checkHealth(integration.name);
    },
    onSuccess: (response) => {
      if (response.data.is_healthy) {
        toast.success(response.data.detail || "Credentials verified");
      } else {
        toast.error(response.data.detail || "Credentials are not valid");
      }
    },
    onError: (error: any) => {
      toast.error(error?.message || "Health check failed");
    },
  });

  const handleCredentialChange = (
    key: string,
    value: string | number | boolean,
  ) => {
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
  };

  const validateCredentials = (): boolean => {
    if (!integration?.config?.credentials) return true;

    const newErrors: Record<string, string> = {};
    Object.entries(integration.config.credentials).forEach(([key, field]) => {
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
    });

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSaveCredentials = () => {
    if (!validateCredentials()) {
      toast.error("Please fill in all required fields");
      return;
    }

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

    if (Object.keys(updatedCredentials).length === 0) {
      hasChangesRef.current = false;
      setHasChanges(false);
      return;
    }

    updateMutation.mutate(updatedCredentials, {
      onSuccess: () => {
        hasChangesRef.current = false;
        setHasChanges(false);
        setDirtyKeys(new Set());
      },
    });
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
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-[var(--vms-ink-muted)]" />
      </div>
    );
  }

  if (!integration) {
    return (
      <div className="space-y-4">
        <button
          onClick={() => router.push(listPath)}
          className="inline-flex min-h-9 items-center gap-1.5 text-sm text-[var(--vms-ink-muted)] transition-colors hover:text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Integrations
        </button>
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
                This integration may have been removed or is unavailable to your account.
              </p>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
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
          The latest refresh failed. Current values and unsaved credential edits are preserved.
        </InlineAlert>
      ) : null}
      {/* Back Button */}
      <button
        onClick={() => router.push(listPath)}
        className="inline-flex min-h-9 items-center gap-1.5 text-sm text-[var(--vms-ink-muted)] transition-colors hover:text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to Integrations
      </button>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start gap-4">
        {/* Logo & Info */}
        <div className="flex items-start gap-4 flex-1">
          <IntegrationTypeIcon
            type={integration.provider}
            logoUrl={integration.logo_url}
            className="h-14 w-14"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-xl font-semibold text-foreground">
                {integration.name}
              </h1>
              {integration.version && (
                <Badge variant="secondary" className="text-xs">
                  v{integration.version}
                </Badge>
              )}
              <IntegrationTypeBadge type={integration.provider} />
            </div>
            <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
              {integration?.config?.description}
            </p>
            {/* External Links */}
            <div className="flex items-center gap-4 mt-2">
              {integration?.config?.website_url && (
                <a
                  href={integration?.config?.website_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
                >
                  <ExternalLink className="h-3 w-3" />
                  Website
                </a>
              )}
              {integration?.config?.docs_url && (
                <a
                  href={integration?.config?.docs_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
                >
                  <FileText className="h-3 w-3" />
                  Docs
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Status Toggle */}
        <div className="flex items-center gap-4 p-4 border border-[var(--vms-line)] rounded-lg bg-muted/30">
          <div className="pr-4 border-r border-[var(--vms-line)]">
            <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">
              Status
            </p>
            <IntegrationStatusToggle
              enabled={integration.enabled}
              onToggle={handleToggle}
              disabled={isToggling}
              showLabel
              size="md"
            />
          </div>
          <div>
            <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">
              Configuration
            </p>
            {integration.configured ? (
              <div className="flex items-center gap-1.5 text-sm text-emerald-600">
                <CheckCircle2 className="h-4 w-4" />
                Configured
                {configuredKeys.size ? (
                  <span className="text-xs text-muted-foreground">
                    · {configuredKeys.size} saved
                  </span>
                ) : null}
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-sm text-amber-600">
                <AlertCircle className="h-4 w-4" />
                Needs Setup
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Content Grid */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Main Content - Credentials Form */}
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader className="pb-4 border-b border-[var(--vms-line)]">
              <div className="flex items-center gap-2">
                <Settings className="h-4 w-4 text-muted-foreground" />
                <CardTitle className="text-base">
                  Credentials Configuration
                </CardTitle>
              </div>
              <CardDescription>
                {configuredKeys.size
                  ? `${configuredKeys.size} credential${configuredKeys.size === 1 ? "" : "s"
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

              {/* Save Button */}
              <div className="flex items-center justify-between mt-6 pt-4 border-t border-[var(--vms-line)]">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => healthCheckMutation.mutate()}
                  disabled={healthCheckMutation.isPending}
                  leftNode={
                    healthCheckMutation.isPending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )
                  }
                >
                  Test credentials
                </Button>

                <Button
                  onClick={handleSaveCredentials}
                  disabled={!hasChanges || updateMutation.isPending}
                  isLoading={updateMutation.isPending}
                  leftNode={<Save className="h-3.5 w-3.5" />}
                >
                  Save Credentials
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
                <Info className="h-4 w-4 text-muted-foreground" />
                <CardTitle className="text-base">Details</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">
                  Type
                </p>
                <p className="text-sm font-medium">
                  {INTEGRATION_TYPE_LABELS[integration.provider]}
                </p>
              </div>

              {integration.last_synced_at && (
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">
                    Last Synced
                  </p>
                  <p className="text-sm">
                    {formatDateTime(integration.last_synced_at)}
                  </p>
                </div>
              )}

              {integration.created_at && (
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">
                    Added
                  </p>
                  <p className="text-sm">
                    {formatDate(integration.created_at)}
                  </p>
                </div>
              )}

              {integration.updated_at && (
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">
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
                  <CreditCard className="h-4 w-4 text-muted-foreground" />
                  <CardTitle className="text-base">Charge payments</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="pt-4 space-y-3">
                <p className="text-xs leading-5 text-muted-foreground">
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
                  <div className="h-8 animate-pulse rounded bg-[var(--vms-surface-subtle)]" />
                ) : paymentSelection.data?.integration_id === integration.id ? (
                  <Badge variant="success">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Active for charges
                  </Badge>
                ) : (
                  <>
                    {paymentSelection.data ? (
                      <p className="text-xs text-muted-foreground">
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
                    <Zap className="h-4 w-4 text-muted-foreground" />
                    <CardTitle className="text-base">Capabilities</CardTitle>
                  </div>
                </CardHeader>
                <CardContent className="pt-4">
                  <ul className="space-y-2">
                    {integration?.capabilities?.map((capability) => (
                      <li
                        key={capability}
                        className="flex items-center gap-2 text-sm text-muted-foreground"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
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
    </div>
  );
}
