"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { adminService } from "@/services/admin-service";
import { PaymentGateway, UpdatePaymentGatewayRequest } from "@/types";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { EmptyState } from "@/components/ui/EmptyState";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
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

export function PaymentGatewaysSection() {
  const queryClient = useQueryClient();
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
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  function clearFieldError(...fields: string[]) {
    setFormError(null);
    if (updateMutation.isError) updateMutation.reset();
    setFieldErrors((current) => {
      if (!fields.some((field) => current[field])) return current;
      const next = { ...current };
      fields.forEach((field) => delete next[field]);
      return next;
    });
  }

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

  const copyWebhookUrl = (gatewayName: string) => {
    const webhookUrl = getWebhookUrl(gatewayName);
    navigator.clipboard.writeText(webhookUrl);
    setCopiedWebhook(gatewayName);
    toast.success("Webhook URL copied to clipboard");
    setTimeout(() => setCopiedWebhook(null), 2000);
  };

  const {
    data: gateways,
    isLoading,
    isError,
    isFetching,
    error,
    refetch,
  } = useQuery<PaymentGateway[]>({
    queryKey: ["admin", "payment-gateways"],
    queryFn: async () => {
      const response = await adminService.getPaymentGateways();
      return response.data;
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({
      gatewayName,
      data,
    }: {
      gatewayName: string;
      data: UpdatePaymentGatewayRequest;
    }) => adminService.updatePaymentGateway(gatewayName, data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["admin", "payment-gateways"],
      });
      setFieldErrors({});
      setFormError(null);
      setEditModalOpen(false);
      setEditingGateway(null);
      toast.success("Payment gateway updated successfully");
    },
    onError: (error: unknown) => {
      const parsed = parseApiError(error);
      const knownFields = [
        "name",
        "description",
        "sandbox_mode",
        "active",
        "api_key",
        "secret_key",
        "secret_hash",
        "contract_code",
        "client_id",
        "client_secret",
        "public_key",
        "base_url",
      ];
      const nextFieldErrors: Record<string, string> = {};
      let hasUnmapped = false;
      for (const [field, message] of Object.entries(parsed.fieldErrors)) {
        if (knownFields.includes(field)) nextFieldErrors[field] = message;
        else hasUnmapped = true;
      }
      setFieldErrors(nextFieldErrors);
      setFormError(
        Object.keys(parsed.fieldErrors).length === 0 || hasUnmapped
          ? parsed.message
          : null,
      );
    },
  });

  const handleOpenEditModal = (gateway: PaymentGateway) => {
    setEditingGateway(gateway);
    setFieldErrors({});
    setFormError(null);
    updateMutation.reset();
    // Standard fields - always included
    const initialFormState: UpdatePaymentGatewayRequest = {
      name: gateway.name,
      description: gateway.description || "",
      sandbox_mode: gateway.sandbox_mode || false,
      active: gateway.active || false,
    };

    // Add credential fields only if they are not null in the gateway response
    if (gateway.api_key !== null) {
      initialFormState.api_key = gateway.api_key;
    }
    if (gateway.secret_key !== null) {
      initialFormState.secret_key = gateway.secret_key;
    }
    if (gateway.secret_hash !== null) {
      initialFormState.secret_hash = gateway.secret_hash;
    }
    if (gateway.contract_code !== null) {
      initialFormState.contract_code = gateway.contract_code;
    }
    if (gateway.client_id !== null) {
      initialFormState.client_id = gateway.client_id;
    }
    if (gateway.client_secret !== null) {
      initialFormState.client_secret = gateway.client_secret;
    }
    if (gateway.public_key !== null) {
      initialFormState.public_key = gateway.public_key;
    }
    if (gateway.base_url !== null) {
      initialFormState.base_url = gateway.base_url;
    }
    if (gateway.redirect_url !== null) {
      initialFormState.redirect_url = gateway.redirect_url;
    }

    setFormState(initialFormState);
    setEditModalOpen(true);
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

    // Only add credential fields that were not null in the original gateway response
    if (editingGateway.api_key !== null) {
      data.api_key = formState.api_key?.trim() || null;
    }
    if (editingGateway.secret_key !== null) {
      data.secret_key = formState.secret_key?.trim() || null;
    }
    if (editingGateway.secret_hash !== null) {
      data.secret_hash = formState.secret_hash?.trim() || null;
    }
    if (editingGateway.contract_code !== null) {
      data.contract_code = formState.contract_code?.trim() || null;
    }
    if (editingGateway.client_id !== null) {
      data.client_id = formState.client_id?.trim() || null;
    }
    if (editingGateway.client_secret !== null) {
      data.client_secret = formState.client_secret?.trim() || null;
    }
    if (editingGateway.public_key !== null) {
      data.public_key = formState.public_key?.trim() || null;
    }
    if (editingGateway.base_url !== null) {
      data.base_url = formState.base_url?.trim() || null;
    }
    if (editingGateway.redirect_url !== null) {
      data.redirect_url = formState.redirect_url?.trim() || null;
    }

    updateMutation.mutate({ gatewayName: editingGateway.name, data });
  };

  if (isLoading) {
    return (
      <div
        role="status"
        className="flex items-center justify-center gap-2 py-12 text-sm text-[var(--vms-ink-muted)]"
      >
        <Loader2
          className="h-5 w-5 animate-spin motion-reduce:animate-none"
          aria-hidden="true"
        />
        Loading payment gateways…
      </div>
    );
  }

  if (isError && !gateways) {
    return (
      <InlineAlert
        tone="danger"
        title="Payment gateways could not be loaded"
        action={
          <Button
            size="sm"
            variant="outline"
            isLoading={isFetching}
            onClick={() => void refetch()}
          >
            Retry
          </Button>
        }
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
          action={
            <Button
              size="sm"
              variant="outline"
              isLoading={isFetching}
              onClick={() => void refetch()}
            >
              Retry
            </Button>
          }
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

      <div className="border border-[var(--vms-line)] rounded-lg">
        <div className="border-b border-[var(--vms-line)] px-4 py-3">
          <h2 className="text-sm font-semibold text-foreground">
            Payment Gateways
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Manage payment gateway credentials and settings
          </p>
        </div>
        <Table
          scrollLabel="Payment gateways"
          scrollHint="Scroll horizontally to compare gateway configuration and status."
        >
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
            {gateways.map((gateway, index) => {
              const webhookUrl = getWebhookUrl(gateway.name);
              const isCopied = copiedWebhook === gateway.name;
              return (
                <TableRow key={index}>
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
                        onClick={() => copyWebhookUrl(gateway.name)}
                        className="p-1.5 hover:bg-muted rounded transition-colors flex-shrink-0"
                        title="Copy webhook URL"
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
                        <CheckCircle2 className="h-3 w-3 mr-1" />
                        Active
                      </Badge>
                    ) : (
                      <Badge variant="secondary" className="text-xs">
                        <XCircle className="h-3 w-3 mr-1" />
                        Inactive
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleOpenEditModal(gateway)}
                      aria-label={`Edit ${gateway.name}`}
                      className="h-7 px-2"
                    >
                      <Edit className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {/* Edit Modal */}
      <Modal
        isOpen={editModalOpen}
        onClose={() => {
          if (!updateMutation.isPending) {
            setEditModalOpen(false);
            setEditingGateway(null);
            setFieldErrors({});
            setFormError(null);
          }
        }}
        title="Edit Payment Gateway"
        size="lg"
      >
        <form onSubmit={handleUpdateGateway} className="space-y-4">
          {formError ? (
            <InlineAlert tone="danger" title="Gateway could not be updated">
              {formError}
            </InlineAlert>
          ) : null}
          <Input
            label="Gateway Name"
            value={formState.name}
            onChange={(e) =>
              setFormState((prev) => ({ ...prev, name: e.target.value }))
            }
            error={fieldErrors.name}
            required
            disabled
          />

          <Input
            label="Description"
            value={formState.description || ""}
            onChange={(e) => {
              clearFieldError("description");
              setFormState((prev) => ({ ...prev, description: e.target.value }));
            }}
            error={fieldErrors.description}
            placeholder="Payment gateway description"
          />

          <div className="grid grid-cols-2 gap-4">
            <Checkbox
              id="payment-gateway-sandbox-mode"
              label="Sandbox mode"
              description="Use the provider's test environment."
              checked={formState.sandbox_mode}
              error={fieldErrors.sandbox_mode}
              onChange={(e) => {
                clearFieldError("sandbox_mode");
                setFormState((prev) => ({
                  ...prev,
                  sandbox_mode: e.target.checked,
                }));
              }}
              className="h-4 w-4"
            />
            <Checkbox
              id="payment-gateway-active"
              label="Active"
              description="Allow this gateway to process payments."
              checked={formState.active}
              error={fieldErrors.active}
              onChange={(e) => {
                clearFieldError("active");
                setFormState((prev) => ({
                  ...prev,
                  active: e.target.checked,
                }));
              }}
              className="h-4 w-4"
            />
          </div>

          {editingGateway?.api_key !== null && (
            <PasswordInput
              label="API Key"
              value={formState.api_key || ""}
              error={fieldErrors.api_key}
              onChange={(e) => {
                clearFieldError("api_key");
                setFormState((prev) => ({ ...prev, api_key: e.target.value }));
              }}
              placeholder="Enter API key"
            />
          )}

          {editingGateway?.secret_key !== null && (
            <PasswordInput
              label="Secret Key"
              value={formState.secret_key || ""}
              error={fieldErrors.secret_key}
              onChange={(e) => {
                clearFieldError("secret_key");
                setFormState((prev) => ({
                  ...prev,
                  secret_key: e.target.value,
                }));
              }}
              placeholder="Enter secret key"
            />
          )}

          {editingGateway?.secret_hash !== null && (
            <PasswordInput
              label="Secret Hash"
              value={formState.secret_hash || ""}
              error={fieldErrors.secret_hash}
              onChange={(e) => {
                clearFieldError("secret_hash");
                setFormState((prev) => ({
                  ...prev,
                  secret_hash: e.target.value,
                }));
              }}
              placeholder="Enter secret hash"
            />
          )}

          {editingGateway?.public_key !== null && (
            <PasswordInput
              label="Public Key"
              value={formState.public_key || ""}
              error={fieldErrors.public_key}
              onChange={(e) => {
                clearFieldError("public_key");
                setFormState((prev) => ({
                  ...prev,
                  public_key: e.target.value,
                }));
              }}
              placeholder="Enter public key"
            />
          )}

          {editingGateway?.contract_code !== null && (
            <PasswordInput
              label="Contract Code"
              value={formState.contract_code || ""}
              error={fieldErrors.contract_code}
              onChange={(e) => {
                clearFieldError("contract_code");
                setFormState((prev) => ({
                  ...prev,
                  contract_code: e.target.value,
                }));
              }}
              placeholder="Enter contract code"
            />
          )}

          {editingGateway?.client_id !== null && (
            <Input
              label="Client ID"
              value={formState.client_id || ""}
              error={fieldErrors.client_id}
              onChange={(e) => {
                clearFieldError("client_id");
                setFormState((prev) => ({ ...prev, client_id: e.target.value }));
              }}
              placeholder="Enter client ID"
            />
          )}

          {editingGateway?.client_secret !== null && (
            <PasswordInput
              label="Client Secret"
              value={formState.client_secret || ""}
              error={fieldErrors.client_secret}
              onChange={(e) => {
                clearFieldError("client_secret");
                setFormState((prev) => ({
                  ...prev,
                  client_secret: e.target.value,
                }));
              }}
              placeholder="Enter client secret"
            />
          )}

          {editingGateway?.base_url !== null && (
            <Input
              label="Base URL"
              value={formState.base_url || ""}
              error={fieldErrors.base_url}
              onChange={(e) => {
                clearFieldError("base_url");
                setFormState((prev) => ({ ...prev, base_url: e.target.value }));
              }}
              placeholder="https://api.example.com"
              type="url"
            />
          )}

          <div className="flex gap-3 pt-2">
            <Button type="submit" isLoading={updateMutation.isPending}>
              Update Gateway
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setEditModalOpen(false);
                setEditingGateway(null);
                setFieldErrors({});
                setFormError(null);
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
