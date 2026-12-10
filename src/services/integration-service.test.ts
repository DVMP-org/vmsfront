import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiClient } from "@/lib/api-client";

import { integrationService } from "./integration-service";

vi.mock("@/lib/api-client", () => ({
    apiClient: {
        get: vi.fn(),
        post: vi.fn(),
        put: vi.fn(),
    },
}));

describe("integration service", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("sends payment endpoint overrides with the credential update", async () => {
        vi.mocked(apiClient.put).mockResolvedValue({ data: {} } as never);

        await integrationService.updateIntegrationCredentials("integration-1", {
            credentials: {},
            payment_endpoints: {
                callback_url: "https://tenant.test/payment/callback",
                webhook_url: "https://tenant.test/payment/webhook",
            },
        });

        expect(apiClient.put).toHaveBeenCalledWith(
            "/admin/integrations/integration-1/credentials",
            {
                credentials: {},
                payment_endpoints: {
                    callback_url: "https://tenant.test/payment/callback",
                    webhook_url: "https://tenant.test/payment/webhook",
                },
            },
        );
    });
});
