import { queryClient } from "@/lib/query-client";
import { integrationService } from "@/services/integration-service";
import { PaginatedResponse } from "@/types";
import {
  CredentialFormValues,
  Integration,
  IntegrationAdminAction,
  IntegrationAdminActionResult,
  IntegrationCredentials,
  PaymentEndpointOverrides,
} from "@/types/integration";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";

export function useIntegrations(
  params: {
    page: number;
    pageSize: number;
    search?: string | null;
    filters?: string | null;
    sort?: string | null;
  },
  options?: { enabled?: boolean },
) {
  return useQuery<PaginatedResponse<Integration>>({
    queryKey: ["integrations", params],
    queryFn: async () => {
      const response = await integrationService.getIntegrations({
        page: params.page,
        pageSize: params.pageSize,
        search: params.search || undefined,
        filters: params.filters || undefined,
        sort: params.sort || undefined,
      });
      return response.data;
    },
    enabled: options?.enabled ?? true,
  });
}

export function useIntegration(integrationId: string | null) {
  return useQuery<Integration>({
    queryKey: ["integration", integrationId],
    queryFn: async () => {
      if (!integrationId) throw new Error("Integration ID is required");
      const response =
        await integrationService.getIntegrationById(integrationId);
      return response.data;
    },
    enabled: !!integrationId,
  });
}

export function useIntegrationAdminActions(
  integrationId: string | null,
  enabled = true,
) {
  return useQuery<IntegrationAdminAction[]>({
    queryKey: ["integration-admin-actions", integrationId],
    queryFn: async () => {
      if (!integrationId) throw new Error("Integration ID is required");
      return (
        await integrationService.getIntegrationAdminActions(integrationId)
      ).data.actions;
    },
    enabled: Boolean(integrationId) && enabled,
  });
}

export function useRunIntegrationAdminAction(integrationId: string) {
  return useMutation({
    mutationFn: async ({
      actionKey,
      input,
    }: {
      actionKey: string;
      input: Record<string, unknown>;
    }): Promise<IntegrationAdminActionResult> =>
      (
        await integrationService.runIntegrationAdminAction(
          integrationId,
          actionKey,
          input,
        )
      ).data,
  });
}

export function useEnableIntegration() {
  return useMutation({
    mutationFn: async (name: string) => {
      return integrationService.enableIntegration(name);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["integrations"] });
      queryClient.invalidateQueries({ queryKey: ["integration"] });
      toast.success("Integration enabled successfully");
    },
    onError: (error: any) => {
      toast.error(error?.message || "Failed to enable integration");
    },
  });
}

export function useDisableIntegration() {
  return useMutation({
    mutationFn: async (name: string) => {
      return integrationService.disableIntegration(name);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["integrations"] });
      queryClient.invalidateQueries({ queryKey: ["integration"] });
      toast.success("Integration disabled successfully");
    },
    onError: (error: any) => {
      toast.error(error?.message || "Failed to disable integration");
    },
  });
}

export function usePaymentGatewaySelection() {
  return useQuery({
    queryKey: ["integrations", "payment-gateway-selection"],
    queryFn: async () => {
      const response = await integrationService.getPaymentGatewaySelection();
      return response.data;
    },
  });
}

export function useSelectPaymentGateway() {
  return useMutation({
    mutationFn: async (integrationId: string) =>
      integrationService.selectPaymentGateway(integrationId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["integrations", "payment-gateway-selection"],
      });
      toast.success("Payment gateway updated for charge payments");
    },
    onError: (error: any) => {
      toast.error(error?.message || "Failed to select the payment gateway");
    },
  });
}

export function useUpdateIntegrationCredentials(integrationId: string) {
  return useMutation({
    mutationFn: async (payload: {
      credentials?: IntegrationCredentials;
      payment_endpoints?: PaymentEndpointOverrides;
    }) => {
      return integrationService.updateIntegrationCredentials(
        integrationId,
        payload,
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["integrations"] });
      queryClient.invalidateQueries({ queryKey: ["integration"] });
      queryClient.invalidateQueries({
        queryKey: ["integration", integrationId],
      });
      toast.success("Integration updated successfully");
    },
    onError: (error: any) => {
      toast.error(error?.message || "Failed to update integration");
    },
  });
}
