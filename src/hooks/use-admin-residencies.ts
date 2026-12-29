import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminService } from "@/services/admin-service";
import {
  ResidentUser,
  ResidentUserCreate,
  PaginatedResponse,
  Residency,
  ResidencyGroup,
  CreateResidencyGroupRequest,
  UpdateResidencyGroupRequest,
  Resident,
  ResidentResidency,
  ResidencyType,
} from "@/types";
import { toast } from "sonner";
import { parseApiError } from "@/lib/error-utils";

// Residencies
export function useAdminResidencies(params: {
  page: number;
  pageSize: number;
  search?: string;
  filters?: string;
  sort?: string;
}) {
  return useQuery<PaginatedResponse<Residency>>({
    queryKey: ["admin", "residencies", params],
    queryFn: async () => {
      const response = await adminService.getResidencies(params);
      return response.data;
    },
  });
}

export function useAdminResidency(residencyId: string | null) {
  return useQuery<Residency>({
    queryKey: ["admin", "residency", residencyId],
    queryFn: async () => {
      if (!residencyId) throw new Error("Residency ID is required");
      const response = await adminService.getResidency(residencyId);
      return response.data;
    },
    enabled: !!residencyId,
  });
}

export function useAdminResidencyResidents(residencyId: string | null) {
  return useQuery<ResidentResidency[]>({
    queryKey: ["admin", "residency", residencyId, "residents"],
    queryFn: async () => {
      if (!residencyId) throw new Error("Residency ID is required");
      const response = await adminService.getResidencyResidents(residencyId);
      return response.data;
    },
    enabled: !!residencyId,
  });
}

export function useCreateResidency() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: {
      name: string;
      description?: string;
      address: string;
    }) => adminService.createResidency(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "residencies"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] });
      toast.success("Residency created successfully!");
    },
    onError: (error: any) => {
      toast.error(parseApiError(error).message);
    },
  });
}

export function useUpdateResidency() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      residencyId,
      data,
    }: {
      residencyId: string;
      data: {
        name?: string;
        description?: string;
        address?: string;
        residency_group_id?: string;
      };
    }) => adminService.updateResidency(residencyId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "residencies"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] });
      toast.success("Residency updated successfully!");
    },
    onError: (error: any) => {
      toast.error(parseApiError(error).message);
    },
  });
}

export function useDeleteResidency() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (residencyId: string) =>
      adminService.deleteResidency(residencyId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "residencies"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] });
      toast.success("Residency deleted successfully!");
    },
    onError: (error: any) => {
      toast.error(parseApiError(error).message);
    },
  });
}

export function useAdminResidencyTypes(params: {
  page: number;
  pageSize: number;
  search?: string;
  status?: string;
  filters?: string;
  sort?: string;
}) {
  return useQuery<PaginatedResponse<ResidencyType>>({
    queryKey: ["admin", "residency-types", params],
    queryFn: async () => {
      const response = await adminService.getResidencyTypes(params);
      return response.data;
    },
  });
}

export function useAdminResidencyType(typeId: string | null) {
  return useQuery<ResidencyType>({
    queryKey: ["admin", "residency-type", typeId],
    queryFn: async () => {
      if (!typeId) throw new Error("Residency Type ID is required");
      const response = await adminService.getResidencyType(typeId);
      return response.data;
    },
    enabled: !!typeId,
  });
}

export function useBulkDeleteResidencies() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (residencyIds: string[]) =>
      adminService.bulkDeleteResidencies(residencyIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "residencies"] });
      toast.success("Residencies deleted successfully!");
    },
    onError: (error: any) => {
      toast.error(parseApiError(error).message);
    },
  });
}

export function useBulkToggleResidencyActive() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (residencyIds: string[]) =>
      adminService.bulkToggleResidencyActive(residencyIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "residencies"] });
      toast.success("Residencies status updated successfully!");
    },
    onError: (error: any) => {
      toast.error(parseApiError(error).message);
    },
  });
}

// Residents
export function useAdminResidents(params: {
  page: number;
  pageSize: number;
  search?: string;
  status?: string;
  filters?: string;
  sort?: string;
}) {
  return useQuery<PaginatedResponse<ResidentUser>>({
    queryKey: ["admin", "residents", params],
    queryFn: async () => {
      const response = await adminService.getResidents(params);
      return response.data;
    },
  });
}

export function useCreateResident() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: ResidentUserCreate) => adminService.createResident(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "residents"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] });
      toast.success("Resident created successfully!");
    },
    onError: (error: any) => {
      toast.error(parseApiError(error).message);
    },
  });
}

export function useAdminResident(residentId: string | null) {
  return useQuery<Resident>({
    queryKey: ["admin", "resident", residentId],
    queryFn: async () => {
      if (!residentId) throw new Error("Resident ID is required");
      const response = await adminService.getResident(residentId);
      return response.data;
    },
    enabled: !!residentId,
  });
}

export function useAdminResidentResidencies(residentId: string | null) {
  return useQuery<ResidentResidency[]>({
    queryKey: ["admin", "resident", residentId, "residencies"],
    queryFn: async () => {
      if (!residentId) throw new Error("Resident ID is required");
      const response = await adminService.getResidentResidencies(residentId);
      return response.data;
    },
    enabled: !!residentId,
  });
}

export function useUpdateResident() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      residentId,
      data,
    }: {
      residentId: string;
      data: any; // Using any to match component usage, or ResidentProfileUpdatePayload
    }) => adminService.updateResident(residentId, data),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "residents"] });
      // Also invalidate single resident query if it exists
      if (response.data?.resident?.id) {
        queryClient.invalidateQueries({
          queryKey: ["admin", "resident", response.data.resident.id],
        });
      }
      toast.success("Resident updated successfully!");
    },
    onError: (error: any) => {
      toast.error(parseApiError(error).message);
    },
  });
}

export function useDeleteResident() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (residentId: string) => adminService.deleteResident(residentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "residents"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] });
      toast.success("Resident deleted successfully!");
    },
    onError: (error: any) => {
      toast.error(parseApiError(error).message);
    },
  });
}

export function useImportResidencies() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (formData: FormData) =>
      adminService.importResidencies(formData),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "residencies"] });
      toast.success(
        `Imported ${response.data.successful} of ${response.data.total} residencies`,
      );
    },
    onError: (error: any) => {
      toast.error(parseApiError(error).message);
    },
  });
}

export function useImportResidents() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (formData: FormData) => adminService.importResidents(formData),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "residents"] });
      toast.success(
        `Imported ${response.data.successful} of ${response.data.total} residents`,
      );
    },
    onError: (error: any) => {
      toast.error(parseApiError(error).message);
    },
  });
}

// Residency Groups
export function useAdminResidencyGroups(params: {
  page: number;
  pageSize: number;
  search?: string;
  filters?: string;
  sort?: string;
}) {
  return useQuery<PaginatedResponse<ResidencyGroup>>({
    queryKey: ["admin", "residency-groups", params],
    queryFn: async () => {
      const response = await adminService.getResidencyGroups(params);
      return response.data;
    },
  });
}

export function useAdminResidencyGroup(groupId: string | null) {
  return useQuery<ResidencyGroup>({
    queryKey: ["admin", "residency-group", groupId],
    queryFn: async () => {
      if (!groupId) throw new Error("Residency group ID is required");
      const response = await adminService.getResidencyGroup(groupId);
      return response.data;
    },
    enabled: !!groupId,
  });
}

export function useCreateResidencyGroup() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateResidencyGroupRequest) =>
      adminService.createResidencyGroup(data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["admin", "residency-groups"],
      });
      toast.success("Residency group created successfully!");
    },
    onError: (error: any) => {
      toast.error(parseApiError(error).message);
    },
  });
}

export function useUpdateResidencyGroup() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      groupId,
      data,
    }: {
      groupId: string;
      data: UpdateResidencyGroupRequest;
    }) => adminService.updateResidencyGroup(groupId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["admin", "residency-groups"],
      });
      toast.success("Residency group updated successfully!");
    },
    onError: (error: any) => {
      toast.error(parseApiError(error).message);
    },
  });
}

export function useDeleteResidencyGroup() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (groupId: string) => adminService.deleteResidencyGroup(groupId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["admin", "residency-groups"],
      });
      toast.success("Residency group deleted successfully!");
    },
    onError: (error: any) => {
      toast.error(parseApiError(error).message);
    },
  });
}

export function useBulkDeleteResidencyGroups() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (groupIds: string[]) =>
      adminService.bulkDeleteResidencyGroups(groupIds),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["admin", "residency-groups"],
      });
      toast.success("Residency groups deleted successfully!");
    },
    onError: (error: any) => {
      toast.error(parseApiError(error).message);
    },
  });
}

export function useToggleResidencyGroupActive() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (groupId: string) =>
      adminService.toggleResidencyGroupActive(groupId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["admin", "residency-groups"],
      });
      toast.success("Residency group status updated successfully!");
    },
    onError: (error: any) => {
      toast.error(parseApiError(error).message);
    },
  });
}

export function useBulkToggleResidencyGroupActive() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (groupIds: string[]) =>
      adminService.bulkToggleResidencyGroupActive(groupIds),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["admin", "residency-groups"],
      });
      toast.success("Residency groups status updated successfully!");
    },
    onError: (error: any) => {
      toast.error(parseApiError(error).message);
    },
  });
}

// Prefetching hooks for performance
export function usePrefetchResidency() {
  const queryClient = useQueryClient();

  return (residencyId: string) => {
    if (!residencyId) return;
    queryClient.prefetchQuery({
      queryKey: ["admin", "residency", residencyId],
      queryFn: async () => {
        const response = await adminService.getResidency(residencyId);
        return response.data;
      },
      staleTime: 5 * 60 * 1000,
    });
  };
}

export function usePrefetchResident() {
  const queryClient = useQueryClient();

  return (residentId: string) => {
    if (!residentId) return;
    queryClient.prefetchQuery({
      queryKey: ["admin", "resident", residentId],
      queryFn: async () => {
        const response = await adminService.getResident(residentId);
        return response.data;
      },
      staleTime: 5 * 60 * 1000,
    });
  };
}
