"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminService } from "@/services/admin-service";
import type { PaymentGateway, UpdatePaymentGatewayRequest } from "@/types";

export const paymentGatewayKeys = {
  all: ["admin", "payment-gateways"] as const,
};

export function usePaymentGateways() {
  return useQuery<PaymentGateway[]>({
    queryKey: paymentGatewayKeys.all,
    queryFn: async () => (await adminService.getPaymentGateways()).data,
  });
}

export function useUpdatePaymentGateway() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: ({
      gatewayName,
      data,
    }: {
      gatewayName: string;
      data: UpdatePaymentGatewayRequest;
    }) => adminService.updatePaymentGateway(gatewayName, data),
    onSuccess: () =>
      client.invalidateQueries({ queryKey: paymentGatewayKeys.all }),
  });
}
