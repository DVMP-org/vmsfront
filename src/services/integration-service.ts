import { apiClient } from "@/lib/api-client";
import { ApiResponse, PaginatedResponse } from "@/types";
import {
  Integration,
  IntegrationAdminAction,
  IntegrationAdminActionResult,
  IntegrationCredentials,
  PaymentEndpointOverrides,
  PaymentGatewaySelection,
  UpdateIntegrationRequest,
} from "@/types/integration";

export const integrationService = {
  // List all integrations
  async getIntegrations(params?: {
    page?: number;
    pageSize?: number;
    search?: string;
    filters?: string;
    sort?: string;
  }): Promise<ApiResponse<PaginatedResponse<Integration>>> {
    return apiClient.get(`/admin/integrations`, {
      params: {
        search: params?.search || undefined,
        filters: params?.filters || undefined,
        sort: params?.sort || undefined,
        page: params?.page || undefined,
        page_size: params?.pageSize || undefined,
      },
    });
  },

  // Get single integration by ID
  async getIntegrationById(
    integrationId: string,
  ): Promise<ApiResponse<Integration>> {
    return apiClient.get(`/admin/integrations/${integrationId}`);
  },

  async getIntegrationAdminActions(
    integrationId: string,
  ): Promise<ApiResponse<{ actions: IntegrationAdminAction[] }>> {
    return apiClient.get(`/admin/integrations/${integrationId}/actions`);
  },

  async runIntegrationAdminAction(
    integrationId: string,
    actionKey: string,
    input: Record<string, unknown>,
  ): Promise<ApiResponse<IntegrationAdminActionResult>> {
    return apiClient.post(
      `/admin/integrations/${integrationId}/actions/${encodeURIComponent(actionKey)}`,
      { input },
    );
  },

  // Update integration (credentials/config)
  async updateIntegrationCredentials(
    integrationId: string,
    payload: {
      credentials?: IntegrationCredentials;
      payment_endpoints?: PaymentEndpointOverrides;
    },
  ): Promise<ApiResponse<Integration>> {
    return apiClient.put(`/admin/integrations/${integrationId}/credentials`, {
      credentials: payload.credentials ?? {},
      ...(payload.payment_endpoints
        ? { payment_endpoints: payload.payment_endpoints }
        : {}),
    });
  },

  // Enable integration
  async enableIntegration(name: string): Promise<ApiResponse<Integration>> {
    return apiClient.post(`/admin/integrations/${name}/enable`);
  },

  // Disable integration
  async disableIntegration(name: string): Promise<ApiResponse<Integration>> {
    return apiClient.post(`/admin/integrations/${name}/disable`);
  },

  // Test current form values without saving them first.
  async testCredentials(
    name: string,
    credentials: Record<string, { value: string | number | boolean }>,
  ): Promise<
    ApiResponse<{
      name: string;
      is_running: boolean;
      is_healthy: boolean;
      detail?: string | null;
    }>
  > {
    return apiClient.post(`/admin/integrations/${name}/test-credentials`, {
      credentials,
    });
  },

  // Organization payment gateway selection
  async getPaymentGatewaySelection(): Promise<
    ApiResponse<PaymentGatewaySelection | null>
  > {
    return apiClient.get("/admin/integrations/payment-gateway");
  },

  async selectPaymentGateway(
    integrationId: string,
  ): Promise<ApiResponse<PaymentGatewaySelection>> {
    return apiClient.put("/admin/integrations/payment-gateway", {
      integration_id: integrationId,
    });
  },
};
