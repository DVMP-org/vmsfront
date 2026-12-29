import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminService } from "@/services/admin-service";
import { adminGateService } from "@/services/admin-gate-service";
import { Gate, CreateGateRequest, UpdateGateRequest } from "@/types/gate";
import {
  GatePass,
  GatePassCheckinRequest,
  GateEvent,
  PaginatedResponse,
  Admin,
  Visitor,
} from "@/types";
import { toast } from "sonner";
import { parseApiError } from "@/lib/error-utils";

// Gate Operations
export function useCheckinPass() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: GatePassCheckinRequest) =>
      adminService.checkinPass(data),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "gate-events"] });
      toast.success(response.data.message || "Check-in successful!");
    },
    onError: (error: any) => {
      toast.error(parseApiError(error).message);
    },
  });
}

export function useCheckoutPass() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: GatePassCheckinRequest) =>
      adminService.checkoutPass(data),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "gate-events"] });
      toast.success(response.data.message || "Check-out successful!");
    },
    onError: (error: any) => {
      toast.error(parseApiError(error).message);
    },
  });
}

// Get visitors by pass code
export function useVisitorsByPassCode(passCode: string | null) {
  return useQuery({
    queryKey: ["admin", "visitors", passCode],
    queryFn: async () => {
      if (!passCode) throw new Error("Pass code is required");
      const response = await adminService.getVisitorsByPassCode(passCode);
      return response.data;
    },
    enabled: !!passCode,
  });
}

export function useAdminVisitors(params: {
  page: number;
  pageSize: number;
  search?: string;
  filters?: string;
  sort?: string;
}) {
  return useQuery<PaginatedResponse<Visitor>>({
    queryKey: ["admin", "visitors", params],
    queryFn: async () => {
      const response = await adminService.getVisitors(params);
      return response.data;
    },
  });
}

export function useAdminVisitor(visitorId: string | null) {
  return useQuery<Visitor>({
    queryKey: ["admin", "visitor", visitorId],
    queryFn: async () => {
      if (!visitorId) throw new Error("Visitor ID is required");
      const response = await adminService.getVisitor(visitorId);
      return response.data;
    },
    enabled: !!visitorId,
  });
}

export function useAdminGatePasses(params: {
  page: number;
  pageSize: number;
  search?: string;
  status?: string;
  filters?: string;
  sort?: string;
}) {
  return useQuery<PaginatedResponse<GatePass>>({
    queryKey: ["admin", "gate-passes", params],
    queryFn: async () => {
      const response = await adminService.getGatePasses(params);
      return response.data;
    },
  });
}

export function useAdminGatePass(passId: string | null) {
  return useQuery<GatePass>({
    queryKey: ["admin", "gate-pass", passId],
    queryFn: async () => {
      if (!passId) throw new Error("Gate pass ID is required");
      const response = await adminService.getGatePass(passId);
      return response.data;
    },
    enabled: !!passId,
  });
}

export function useAdminGateEvents(params: {
  page: number;
  pageSize: number;
  passId?: string;
  residencyId?: string;
  search?: string;
  filters?: string;
  sort?: string;
}) {
  return useQuery<PaginatedResponse<GateEvent>>({
    queryKey: ["admin", "gate-events", params],
    queryFn: async () => {
      const response = await adminService.getGateEvents(params);
      return response.data;
    },
  });
}

export function useAdminGateEvent(eventId: string | null) {
  return useQuery<GateEvent>({
    queryKey: ["admin", "gate-event", eventId],
    queryFn: async () => {
      if (!eventId) throw new Error("Event ID is required");
      const response = await adminService.getGateEvent(eventId);
      return response.data;
    },
    enabled: !!eventId,
  });
}

export function useAdminGatePassEvents(
  passId: string | null,
  params: { page: number; pageSize: number },
) {
  return useQuery<GateEvent[]>({
    queryKey: ["admin", "gate-pass-events", passId, params],
    queryFn: async () => {
      if (!passId) throw new Error("Pass ID is required");
      const response = await adminService.getGatePassEvents(passId, params);
      return response.data;
    },
    enabled: !!passId,
  });
}

// Gates
export function useAdminGates(params: {
  page: number;
  pageSize: number;
  search?: string;
  filters?: string;
  sort?: string;
}) {
  return useQuery<PaginatedResponse<Gate>>({
    queryKey: ["admin", "gates", params],
    queryFn: async () => {
      const response = await adminGateService.getGates(params);
      return response.data;
    },
    placeholderData: (previousData, previousQuery) => {
      const previousParams = previousQuery?.queryKey[2] as
        typeof params | undefined;
      if (!previousParams) return undefined;
      return JSON.stringify({ ...previousParams, page: undefined }) ===
        JSON.stringify({ ...params, page: undefined })
        ? previousData
        : undefined;
    },
  });
}

export function useAdminGate(gateId: string | null) {
  return useQuery<Gate>({
    queryKey: ["admin", "gate", gateId],
    queryFn: async () => {
      if (!gateId) throw new Error("Gate ID is required");
      const response = await adminGateService.getGate(gateId);
      return response.data;
    },
    enabled: !!gateId,
  });
}

export function useCreateGate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateGateRequest) => adminGateService.createGate(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "gates"] });
      toast.success("Gate created successfully!");
    },
    onError: (error: any) => {
      toast.error(parseApiError(error).message);
    },
  });
}

export function useUpdateGate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      gateId,
      data,
    }: {
      gateId: string;
      data: UpdateGateRequest;
    }) => adminGateService.updateGate(gateId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "gates"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "gate"] });
      toast.success("Gate updated successfully!");
    },
    onError: (error: any) => {
      toast.error(parseApiError(error).message);
    },
  });
}

export function useDeleteGate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (gateId: string) => adminGateService.deleteGate(gateId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "gates"] });
      toast.success("Gate deleted successfully!");
    },
    onError: (error: any) => {
      toast.error(parseApiError(error).message);
    },
  });
}

export function useToggleGateAdminStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      gateId,
      gateAdminIds,
    }: {
      gateId: string;
      gateAdminIds: string[];
    }) => adminGateService.toggleGateAdminStatus(gateId, gateAdminIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "gates"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "gate"] });
      toast.success("Admin status toggled!");
    },
    onError: (error: any) => {
      toast.error(parseApiError(error).message);
    },
  });
}

export function useAdminGateDependencyMap() {
  return useQuery({
    queryKey: ["admin", "gate", "dependency-map"],
    queryFn: async () => {
      const response = await adminGateService.getGateDependencyMap();
      return response.data;
    },
  });
}
