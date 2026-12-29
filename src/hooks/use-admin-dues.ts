import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminService } from "@/services/admin-service";
import {
  PaginatedResponse,
  Residency,
  Due,
  CreateDueRequest,
  ResidencyDue,
} from "@/types";
import { toast } from "sonner";
import { parseApiError } from "@/lib/error-utils";

// Dues
export function useAdminDues(params: {
  page: number;
  pageSize: number;
  search?: string;
  filters?: string;
  sort?: string;
}) {
  return useQuery<PaginatedResponse<Due>>({
    queryKey: ["admin", "dues", params],
    queryFn: async () => {
      const response = await adminService.getDues(params);
      return response.data;
    },
  });
}

export function useCreateDue() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateDueRequest) => adminService.createDue(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "dues"] });
      toast.success("Due created successfully!");
    },
    onError: (error: any) => {
      toast.error(parseApiError(error).message);
    },
  });
}

export function useAdminDue(dueId: string | null) {
  return useQuery<Due>({
    queryKey: ["admin", "due", dueId],
    queryFn: async () => {
      if (!dueId) throw new Error("Due ID is required");
      const response = await adminService.getDue(dueId);
      return response.data;
    },
    enabled: !!dueId,
  });
}

export function useUpdateDue() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      dueId,
      data,
    }: {
      dueId: string;
      data: Partial<CreateDueRequest>;
    }) => adminService.updateDue(dueId, data),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "dues"] });
      if (response.data?.id) {
        queryClient.invalidateQueries({
          queryKey: ["admin", "due", response.data.id],
        });
      }
      toast.success("Due updated successfully!");
    },
    onError: (error: any) => {
      toast.error(parseApiError(error).message);
    },
  });
}

export function useDeleteDue() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (dueId: string) => adminService.deleteDue(dueId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "dues"] });
      toast.success("Due deleted successfully!");
    },
    onError: (error: any) => {
      toast.error(parseApiError(error).message);
    },
  });
}

export function useAdminDueResidencies(
  dueId: string | null,
  params: {
    page: number;
    pageSize: number;
    search?: string;
  },
) {
  return useQuery<PaginatedResponse<ResidencyDue>>({
    queryKey: ["admin", "due-residencies", dueId, params],
    queryFn: async () => {
      if (!dueId) throw new Error("Due ID is required");
      const response = await adminService.getDueResidencies(dueId, params);
      return response.data;
    },
    enabled: !!dueId,
  });
}

export function useAdminResidencyDue(
  dueId: string | null,
  residencyId: string | null,
) {
  return useQuery<ResidencyDue>({
    queryKey: ["admin", "residency-due", dueId, residencyId],
    queryFn: async () => {
      if (!dueId || !residencyId)
        throw new Error("Due ID and Residency ID are required");
      const response = await adminService.getResidencyDue(dueId, residencyId);
      return response.data;
    },
    enabled: !!dueId && !!residencyId,
  });
}

export function useAdminDueSchedules(
  dueId: string | null,
  residencyId: string | null,
  page: number = 1,
  pageSize: number = 10,
  filters?: string,
  sorts?: string,
) {
  return useQuery({
    queryKey: [
      "admin",
      "due-schedules",
      dueId,
      residencyId,
      page,
      pageSize,
      filters,
      sorts,
    ],
    queryFn: async () => {
      if (!dueId || !residencyId)
        throw new Error("Due and Residency ID are required");
      const response = await adminService.getDueSchedules(
        dueId,
        residencyId,
        page,
        pageSize,
        filters,
        sorts,
      );
      return response.data;
    },
    enabled: !!dueId && !!residencyId,
  });
}

export function useAdminDuePayments(
  dueId: string | null,
  residencyId: string | null,
  page: number = 1,
  pageSize: number = 10,
  filters?: string,
  sorts?: string,
) {
  return useQuery({
    queryKey: [
      "admin",
      "due-payments",
      dueId,
      residencyId,
      page,
      pageSize,
      filters,
      sorts,
    ],
    queryFn: async () => {
      if (!dueId || !residencyId)
        throw new Error("Due and Residency ID are required");
      const response = await adminService.getDuePayments(
        dueId,
        residencyId,
        page,
        pageSize,
        filters,
        sorts,
      );
      return response.data;
    },
    enabled: !!dueId && !!residencyId,
  });
}
