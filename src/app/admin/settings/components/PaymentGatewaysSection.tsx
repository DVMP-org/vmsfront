"use client";

import { useState } from "react";
import { PaymentGateway, UpdatePaymentGatewayRequest } from "@/types";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { EmptyState } from "@/components/ui/EmptyState";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Input } from "@/components/ui/Input";
import {
  FormDrawer,
  FormRecordSummary,
} from "@/components/ui/form/FormDrawer";
import { FormSection } from "@/components/ui/form/FormSection";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/Table";
import { Badge } from "@/components/ui/Badge";
import { toast } from "sonner";
import {
  Edit,
  CheckCircle2,
  XCircle,
  Loader2,
  AlertCircle,
  Copy,
  Check,
  Webhook,
} from "lucide-react";
import { PasswordInput } from "@/components/ui/password-input";
import { parseApiError } from "@/lib/error-utils";
import {
  usePaymentGateways,
  useUpdatePaymentGateway,
} from "@/features/payment-gateways/queries";

export function PaymentGatewaysSection() {
  const [editingGateway, setEditingGateway] = useState<PaymentGateway | null>(
    null,
  );
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [copiedWebhook, setCopiedWebhook] = useState<string | null>(null);
  const [formState, setFormState] = useState<UpdatePaymentGatewayRequest>({
    name: "",
    description: "",
    sandbox_mode: false,
    active: false,
  });

  // Get base URL for webhook generation (uses API URL since webhooks go to backend)
  const getBaseUrl = () => {
    if (typeof window === "undefined") return "";
    // Use API URL from environment variable (webhooks go to backend API)
    const apiUrl: string | undefined = process.env.NEXT_PUBLIC_API_URL;

    try {
      // Handle both full URLs and hostname-only strings
      if (apiUrl?.startsWith("http://") || apiUrl?.startsWith("https://")) {
        const url = new URL(apiUrl);
        return `${url.protocol}//${url.host}`;
      } else {
        // If it's a hostname only (like "api.gatekeeperhq.cfd"), add protocol
        const protocol = window.location.protocol;
        return `${protocol}//${apiUrl?.replace(/^\/+/, "")}`;
      }
    } catch {
      // Fallback to current origin if parsing fails
      return window.location.origin;
    }
  };

  // Generate webhook URL for a gateway
  const getWebhookUrl = (gatewayName: string) => {
    const baseUrl = getBaseUrl();
    const gatewaySlug = gatewayName.toLowerCase().replace(/\s+/g, "-");
    return `${baseUrl}/payment/webhook/${gatewaySlug}`;
  };

  const copyWebhookUrl = async (gatewayName: string) => {
    const webhookUrl = getWebhookUrl(gatewayName);
    try {
      await navigator.clipboard.writeText(webhookUrl);
      setCopiedWebhook(gatewayName);
      toast.success("Webhook URL copied to clipboard");
      window.setTimeout(() => setCopiedWebhook(null), 2000);
    } catch {
      toast.error("Could not copy the webhook URL. Copy it from the row.");
    }
  };

  const {
    data: gateways,
    isLoading,
    isError,
    isFetching,
    error,
    refetch,
  } = usePaymentGateways();
  const updateMutation = useUpdatePaymentGateway();

  const updateFormField = <Key extends keyof UpdatePaymentGatewayRequest>(
    key: Key,
    value: UpdatePaymentGatewayRequest[Key],
  ) => {
    updateMutation.reset();
    setFormState((current) => ({ ...current, [key]: value }));
  };

  const closeEditor = () => {
    if (updateMutation.isPending) return;
    setEditModalOpen(false);
    setEditingGateway(null);
    updateMutation.reset();
  };

  const handleUpdateSuccess = () => {
    setEditModalOpen(false);
    setEditingGateway(null);
    toast.success("Payment gateway updated successfully");
  };

  const handleUpdateGateway = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editingGateway) return;

    // Standard fields - always included
    const data: UpdatePaymentGatewayRequest = {
      name: formState.name.trim(),
      description: formState.description?.trim() || null,
      sandbox_mode: formState.sandbox_mode,
      active: formState.active,
    };

    // Only send credential fields supported by this gateway.
    if (editingGateway.api_key != null) {
      data.api_key = formState.api_key?.trim() || null;
    }
    if (editingGateway.secret_key != null) {
      data.secret_key = formState.secret_key?.trim() || null;
    }
    if (editingGateway.secret_hash != null) {
      data.secret_hash = formState.secret_hash?.trim() || null;
    }
    if (editingGateway.contract_code != null) {
      data.contract_code = formState.contract_code?.trim() || null;
    }
    if (editingGateway.client_id != null) {
      data.client_id = formState.client_id?.trim() || null;
    }
    if (editingGateway.client_secret != null) {
      data.client_secret = formState.client_secret?.trim() || null;
    }
    if (editingGateway.public_key != null) {
      data.public_key = formState.public_key?.trim() || null;
    }
    if (editingGateway.base_url != null) {
      data.base_url = formState.base_url?.trim() || null;
    }
    if (editingGateway.redirect_url != null) {
      data.redirect_url = formState.redirect_url?.trim() || null;
    }

    updateMutation.mutate(
      { gatewayName: editingGateway.name, data },
      { onSuccess: handleUpdateSuccess },
    );
  };

  const openEditor = (gateway: PaymentGateway) => {
    setEditingGateway(gateway);
    updateMutation.reset();
    // Standard fields - always included
    const initialFormState: UpdatePaymentGatewayRequest = {
      name: gateway.name,
      description: gateway.description || "",
      sandbox_mode: gateway.sandbox_mode || false,
      active: gateway.active || false,
    };

    // Add credential fields only if the gateway supports them.
    if (gateway.api_key != null) {
      initialFormState.api_key = gateway.api_key;
    }
    if (gateway.secret_key != null) {
      initialFormState.secret_key = gateway.secret_key;
    }
    if (gateway.secret_hash != null) {
      initialFormState.secret_hash = gateway.secret_hash;
    }
    if (gateway.contract_code != null) {
      initialFormState.contract_code = gateway.contract_code;
    }
    if (gateway.client_id != null) {
      initialFormState.client_id = gateway.client_id;
    }
    if (gateway.client_secret != null) {
      initialFormState.client_secret = gateway.client_secret;
    }
    if (gateway.public_key != null) {
      initialFormState.public_key = gateway.public_key;
    }
    if (gateway.base_url != null) {
      initialFormState.base_url = gateway.base_url;
    }
    if (gateway.redirect_url != null) {
      initialFormState.redirect_url = gateway.redirect_url;
    }

    setFormState(initialFormState);
    setEditModalOpen(true);
  };

  const errorMessage = updateMutation.isError
    ? parseApiError(updateMutation.error).message
    : null;

  if (isLoading) {
    return (
      <div role="status" className="flex items-center justify-center gap-2 py-12 text-sm text-[var(--vms-ink-muted)]">
        <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
        Loading payment gateways…
      </div>
    );
  }

  if (isError && !gateways) {
    return (
      <InlineAlert
        tone="danger"
        title="Payment gateways could not be loaded"
        action={<Button size="sm" variant="outline" isLoading={isFetching} onClick={() => void refetch()}>Retry</Button>}
      >
        {parseApiError(error).message}
      </InlineAlert>
    );
  }

  if (!gateways?.length) {
    return (
      <EmptyState
        title="No payment gateways configured"
        description="Available gateways will appear here when configured for this organization."
      />
    );
  }

  const hasActiveGateway = gateways.some((gateway) => gateway.active);

  return (
    <>
      {isError ? (
        <InlineAlert
          tone="warning"
          title="Showing the last loaded gateways"
          action={<Button size="sm" variant="outline" isLoading={isFetching} onClick={() => void refetch()}>Retry</Button>}
        >
          Refresh failed. {parseApiError(error).message}
        </InlineAlert>
      ) : null}
      {!hasActiveGateway && (
        <div className="border border-amber-200 bg-amber-50/50 rounded-lg p-4 mb-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="h-4 w-4 text-amber-600 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-sm font-medium text-amber-900">
                Payment Gateway Required
              </p>
              <p className="text-xs text-amber-700 mt-0.5">
                At least one payment gateway needs to be set to active for
                payments to work. Please configure and activate a payment
                gateway.
              </p>
            </div>
          </div>
        </div>
      )}

      <section className="overflow-hidden rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)]">
        <div className="border-b border-[var(--vms-line)] px-4 py-3">
          <h2 className="text-sm font-semibold text-[var(--vms-ink)]">
            Payment Gateways
          </h2>
          <p className="mt-0.5 text-xs text-[var(--vms-ink-muted)]">
            Manage payment gateway credentials and settings
          </p>
        </div>
        <p className="sr-only" role="status" aria-live="polite">
          {copiedWebhook ? `Webhook URL copied for ${copiedWebhook}.` : ""}
        </p>
        <div
          role="region"
          aria-label="Payment gateway table"
          tabIndex={0}
          className="hidden overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--vms-focus)] xl:block"
        >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[180px]">Gateway</TableHead>
              <TableHead>Description</TableHead>
              <TableHead className="w-[280px]">Webhook URL</TableHead>
              <TableHead className="w-[100px]">Mode</TableHead>
              <TableHead className="w-[100px]">Status</TableHead>
              <TableHead className="w-[80px] text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
              {gateways.map((gateway) => {
              const webhookUrl = getWebhookUrl(gateway.name);
              const isCopied = copiedWebhook === gateway.name;
              return (
                <TableRow key={gateway.name}>
                  <TableCell>
                    <div className="font-medium text-sm text-foreground">
                      {gateway.name}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="text-xs text-muted-foreground">
                      {gateway.description || "—"}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 bg-muted/50 rounded px-2 py-1.5 border border-[var(--vms-line)]">
                          <Webhook className="h-3 w-3 text-muted-foreground flex-shrink-0" />
                          <code className="text-xs font-mono text-foreground truncate">
                            {webhookUrl}
                          </code>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyWebhookUrl(gateway.name)}
                        className="grid h-11 w-11 shrink-0 place-items-center rounded-[var(--vms-radius-control)] text-[var(--vms-ink-muted)] transition-colors hover:bg-[var(--vms-surface-subtle)] hover:text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                        aria-label={`${isCopied ? "Copied" : "Copy"} webhook URL for ${gateway.name}`}
                      >
                        {isCopied ? (
                          <Check className="h-3.5 w-3.5 text-green-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                        )}
                      </button>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={gateway.sandbox_mode ? "secondary" : "default"}
                      className="text-xs"
                    >
                      {gateway.sandbox_mode ? "Sandbox" : "Live"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {gateway.active ? (
                      <Badge className="bg-green-500 text-white text-xs">
                        <CheckCircle2
                          aria-hidden="true"
                          className="mr-1 h-3 w-3"
                        />
                        Active
                      </Badge>
                    ) : (
                      <Badge variant="secondary" className="text-xs">
                        <XCircle
                          aria-hidden="true"
                          className="mr-1 h-3 w-3"
                        />
                        Inactive
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openEditor(gateway)}
                      className="min-h-11 min-w-11 px-2"
                      aria-label={`Edit ${gateway.name} payment gateway`}
                    >
                      <Edit className="h-3.5 w-3.5" />
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        </div>

        <ul className="divide-y divide-[var(--vms-line)] xl:hidden">
          {gateways.map((gateway) => {
            const webhookUrl = getWebhookUrl(gateway.name);
            const isCopied = copiedWebhook === gateway.name;
            return (
              <li key={gateway.name} className="space-y-4 p-4">
                <div className="flex min-w-0 items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold text-[var(--vms-ink)]">
                      {gateway.name}
                    </h3>
                    <p className="mt-1 text-xs leading-5 text-[var(--vms-ink-muted)]">
                      {gateway.description || "No description provided"}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="min-h-11 min-w-11 shrink-0 px-2"
                    onClick={() => openEditor(gateway)}
                    aria-label={`Edit ${gateway.name} payment gateway`}
                  >
                    <Edit className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={gateway.sandbox_mode ? "secondary" : "default"}>
                    {gateway.sandbox_mode ? "Sandbox" : "Live"}
                  </Badge>
                  {gateway.active ? (
                    <Badge className="bg-[var(--vms-success-subtle)] text-[var(--vms-success)]">
                      <CheckCircle2 className="mr-1 h-3 w-3" aria-hidden="true" />
                      Active
                    </Badge>
                  ) : (
                    <Badge variant="secondary">
                      <XCircle className="mr-1 h-3 w-3" aria-hidden="true" />
                      Inactive
                    </Badge>
                  )}
                </div>
                <div className="space-y-2 rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] p-3">
                  <p className="text-xs font-semibold text-[var(--vms-ink-muted)]">
                    Webhook URL
                  </p>
                  <code className="block break-all text-xs leading-5 text-[var(--vms-ink)]">
                    {webhookUrl}
                  </code>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="min-h-11 w-full"
                    onClick={() => copyWebhookUrl(gateway.name)}
                    aria-label={`${isCopied ? "Copy again" : "Copy"} ${gateway.name} webhook URL`}
                  >
                    {isCopied ? (
                      <Check className="mr-2 h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Copy className="mr-2 h-4 w-4" aria-hidden="true" />
                    )}
                    {isCopied ? "Copied" : "Copy webhook URL"}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <FormDrawer
        isOpen={editModalOpen}
        onClose={closeEditor}
        title="Edit payment gateway"
        description="Update provider settings and connection details for organization payments."
        size="lg"
        onSubmit={handleUpdateGateway}
        submitLabel="Save gateway settings"
        isSubmitting={updateMutation.isPending}
        canSubmit={Boolean(editingGateway) && !updateMutation.isPending}
        footerNote="Changes take effect after the gateway settings are saved."
        error={errorMessage}
      >
        {editingGateway ? (
          <FormRecordSummary
            title={editingGateway.name}
            meta="Organization payment provider"
            trailing={
              <Badge variant={formState.active ? "default" : "secondary"}>
                {formState.active ? "Active" : "Inactive"}
              </Badge>
            }
          />
        ) : null}

        <FormSection
          title="Gateway details"
          description="Review the provider identity and choose how payments are processed."
        >
          <Input
            label="Gateway name"
            value={formState.name}
            onChange={(event) => updateFormField("name", event.target.value)}
            required
            disabled
          />
          <Input
            label="Description"
            value={formState.description || ""}
            onChange={(event) =>
              updateFormField("description", event.target.value)
            }
            placeholder="Payment gateway description"
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Checkbox
              id="payment-gateway-sandbox-mode"
              label="Sandbox mode"
              description="Use the provider test environment."
              checked={formState.sandbox_mode}
              onChange={(event) =>
                updateFormField("sandbox_mode", event.target.checked)
              }
            />
            <Checkbox
              id="payment-gateway-active"
              label="Active"
              description="Allow this gateway to process payments."
              checked={formState.active}
              onChange={(event) =>
                updateFormField("active", event.target.checked)
              }
            />
          </div>
        </FormSection>

        <FormSection
          title="Provider credentials"
          description="Only fields supported by this gateway appear here."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            {editingGateway?.api_key != null ? (
              <PasswordInput
                label="API key"
                value={formState.api_key || ""}
                onChange={(event) =>
                  updateFormField("api_key", event.target.value)
                }
                placeholder="Enter API key"
              />
            ) : null}
            {editingGateway?.secret_key != null ? (
              <PasswordInput
                label="Secret key"
                value={formState.secret_key || ""}
                onChange={(event) =>
                  updateFormField("secret_key", event.target.value)
                }
                placeholder="Enter secret key"
              />
            ) : null}
            {editingGateway?.secret_hash != null ? (
              <PasswordInput
                label="Secret hash"
                value={formState.secret_hash || ""}
                onChange={(event) =>
                  updateFormField("secret_hash", event.target.value)
                }
                placeholder="Enter secret hash"
              />
            ) : null}
            {editingGateway?.public_key != null ? (
              <PasswordInput
                label="Public key"
                value={formState.public_key || ""}
                onChange={(event) =>
                  updateFormField("public_key", event.target.value)
                }
                placeholder="Enter public key"
              />
            ) : null}
            {editingGateway?.contract_code != null ? (
              <PasswordInput
                label="Contract code"
                value={formState.contract_code || ""}
                onChange={(event) =>
                  updateFormField("contract_code", event.target.value)
                }
                placeholder="Enter contract code"
              />
            ) : null}
            {editingGateway?.client_id != null ? (
              <Input
                label="Client ID"
                value={formState.client_id || ""}
                onChange={(event) =>
                  updateFormField("client_id", event.target.value)
                }
                placeholder="Enter client ID"
              />
            ) : null}
            {editingGateway?.client_secret != null ? (
              <PasswordInput
                label="Client secret"
                value={formState.client_secret || ""}
                onChange={(event) =>
                  updateFormField("client_secret", event.target.value)
                }
                placeholder="Enter client secret"
              />
            ) : null}
          </div>
          {editingGateway &&
          [
            editingGateway.api_key,
            editingGateway.secret_key,
            editingGateway.secret_hash,
            editingGateway.public_key,
            editingGateway.contract_code,
            editingGateway.client_id,
            editingGateway.client_secret,
          ].every((value) => value == null) ? (
            <p className="text-sm text-[var(--vms-ink-muted)]">
              This gateway has no editable credential fields.
            </p>
          ) : null}
        </FormSection>

        <FormSection
          title="Connection URLs"
          description="Provider and callback addresses used by this gateway."
        >
          <div className="grid gap-4">
            {editingGateway?.base_url != null ? (
              <Input
                label="Base URL"
                value={formState.base_url || ""}
                onChange={(event) =>
                  updateFormField("base_url", event.target.value)
                }
                placeholder="https://api.example.com"
                type="url"
              />
            ) : null}
            {editingGateway?.redirect_url != null ? (
              <Input
                label="Redirect URL"
                value={formState.redirect_url || ""}
                onChange={(event) =>
                  updateFormField("redirect_url", event.target.value)
                }
                placeholder="https://example.com/payment/return"
                type="url"
              />
            ) : null}
          </div>
          {editingGateway &&
          editingGateway.base_url == null &&
          editingGateway.redirect_url == null ? (
            <p className="text-sm text-[var(--vms-ink-muted)]">
              No connection URLs are configured for this gateway.
            </p>
          ) : null}
        </FormSection>
      </FormDrawer>
    </>
  );
}
