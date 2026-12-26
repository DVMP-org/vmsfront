import { useQuery } from "@tanstack/react-query";
import { adminService } from "@/services/admin-service";

// Transactions
export function useAdminTransactions(params: {
  page: number;
  pageSize: number;
  search?: string;
  filters?: string;
  sort?: string;
}) {
  return useQuery({
    queryKey: ["admin", "transactions", params],
    queryFn: async () => {
      const response = await adminService.getTransactions(params);
      return response.data;
    },
    placeholderData: (previousData, previousQuery) => {
      const previousParams = previousQuery?.queryKey[2] as
        | typeof params
        | undefined;
      if (!previousParams) return undefined;
      return JSON.stringify({ ...previousParams, page: undefined }) ===
        JSON.stringify({ ...params, page: undefined })
        ? previousData
        : undefined;
    },
  });
}

export function useAdminTransaction(transactionId: string | null) {
  return useQuery({
    queryKey: ["admin", "transaction", transactionId],
    queryFn: async () => {
      if (!transactionId) throw new Error("Transaction ID is required");
      const response = await adminService.getTransaction(transactionId);
      return response.data;
    },
    enabled: !!transactionId,
  });
}
