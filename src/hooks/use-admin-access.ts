import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminService } from "@/services/admin-service";
import { CreateAdminRequest, PaginatedResponse, Admin, AdminRole } from "@/types";
import { toast } from "sonner";
import { parseApiError } from "@/lib/error-utils";

// Admins
export function useAdmins(params: {
  page: number;
  pageSize: number;
  search?: string;
  sort?: string;
  filters?: string;
}) {
  return useQuery<PaginatedResponse<Admin>>({
    queryKey: ["admin", "admins", params],
    queryFn: async () => {
      const response = await adminService.getAdmins(params);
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

export function useCreateAdmin() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateAdminRequest) => adminService.createAdmin(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "admins"] });
      toast.success("Admin created successfully!");
    },
    onError: (error: any) => {
      toast.error(parseApiError(error).message);
    },
  });
}

export function useUpdateAdminRole() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ adminId, roleId }: { adminId: string; roleId: string }) =>
      adminService.updateAdminRole(adminId, { role_id: roleId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "admins"] });
      toast.success("Admin role updated successfully!");
    },
    onError: (error: any) => {
      toast.error(parseApiError(error).message);
    },
  });
}

export function useAdminDeleteRole() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (roleId: string) => adminService.deleteRole(roleId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "roles"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "admins"] });
      toast.success("Role deleted successfully!");
    },
    onError: (error: any) => {
      toast.error(parseApiError(error).message);
    },
  });
}

export function useUpdateRole() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      roleId,
      data,
    }: {
      roleId: string;
      data: Partial<{
        name: string;
        code: string;
        description: string;
        permissions: any;
      }>;
    }) => adminService.updateRole(roleId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "roles"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "admins"] });
      toast.success("Role updated successfully!");
    },
    onError: (error: any) => {
      toast.error(parseApiError(error).message);
    },
  });
}

export function useDeleteAdmin() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (adminId: string) => adminService.deleteAdmin(adminId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "admins"] });
      toast.success("Admin deleted successfully!");
    },
    onError: (error: any) => {
      toast.error(parseApiError(error).message);
    },
  });
}

// Roles
export function useAdminRoles(params: {
  page: number;
  pageSize: number;
  search?: string;
  sort?: string;
  filters?: string;
}) {
  return useQuery<PaginatedResponse<AdminRole>>({
    queryKey: ["admin", "roles", params],
    queryFn: async () => {
      const response = await adminService.getRoles(params);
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

export function useAdminRole(roleId: string | null) {
  return useQuery({
    queryKey: ["admin", "role", roleId],
    queryFn: async () => {
      if (!roleId) throw new Error("Role ID is required");
      const response = await adminService.getRole(roleId);
      return response.data;
    },
    enabled: !!roleId,
  });
}

export function useAdminPermissions() {
  return useQuery({
    queryKey: ["admin", "permissions"],
    queryFn: async () => {
      const response = await adminService.getAllPermissions();
      return response.data.permissions;
    },
  });
}

export function useCreateRole() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: {
      name: string;
      code: string;
      description?: string;
      permissions: string[] | Record<string, string[]> | string;
    }) => adminService.createRole(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "roles"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] });
      toast.success("Role created successfully!");
    },
    onError: (error: any) => {
      toast.error(parseApiError(error).message);
    },
  });
}

export function useAdminUsers() {
  return useQuery({
    queryKey: ["admin", "users"],
    queryFn: async () => {
      const response = await adminService.getUsers();
      return response.data;
    },
  });
}
