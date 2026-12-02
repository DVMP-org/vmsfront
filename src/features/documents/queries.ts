"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { placesApi, type PlaceTreeNode } from "@/features/places/api";
import { parseApiError } from "@/lib/error-utils";

import { documentsApi, SITE_DOCUMENT_PAGE_SIZE } from "./api";
import type {
  DocumentBulkUpdateInput,
  DocumentCreateInput,
  DocumentUpdateInput,
} from "./types";

export const documentKeys = {
  all: ["documents"] as const,
  site: (siteId?: string | null) =>
    ["documents", "site", siteId ?? "none"] as const,
  folders: (siteId?: string | null) =>
    [...documentKeys.site(siteId), "folders"] as const,
  sitePage: (
    siteId: string | null | undefined,
    page: number,
    siteWideOnly = false,
    folderId?: string | null,
    rootOnly = false,
    search = "",
  ) =>
    [
      ...documentKeys.site(siteId),
      page,
      siteWideOnly,
      folderId ?? "all-folders",
      rootOnly,
      search,
    ] as const,
  templates: (siteId?: string | null) =>
    [...documentKeys.site(siteId), "templates"] as const,
  place: (placeId?: string | null) =>
    ["documents", "place", placeId ?? "none"] as const,
  placePage: (placeId: string | null | undefined, page: number) =>
    [...documentKeys.place(placeId), page] as const,
  acknowledgements: (siteId: string, documentId: string, page: number) =>
    [
      ...documentKeys.site(siteId),
      documentId,
      "acknowledgements",
      page,
    ] as const,
};

export function useSiteDocumentFolders(siteId?: string | null, enabled = true) {
  return useQuery({
    queryKey: documentKeys.folders(siteId),
    queryFn: () => documentsApi.listFolders(siteId!),
    enabled: Boolean(siteId && enabled),
    retry: false,
  });
}

export function useCreateDocumentFolder(siteId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: { name: string; parent_folder_id?: string | null }) =>
      documentsApi.createFolder(siteId, body),
    onSuccess: async () => {
      await client.invalidateQueries({
        queryKey: documentKeys.folders(siteId),
      });
      toast.success("Folder created");
    },
    onError: (error) => toast.error(parseApiError(error).message),
  });
}

export function useUpdateDocumentFolder(siteId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) =>
      documentsApi.updateFolder(siteId, id, name),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: documentKeys.site(siteId) });
      toast.success("Folder renamed");
    },
    onError: (error) => toast.error(parseApiError(error).message),
  });
}

export function useDeleteDocumentFolder(siteId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => documentsApi.deleteFolder(siteId, id),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: documentKeys.site(siteId) });
      toast.success("Folder removed; contents moved up");
    },
    onError: (error) => toast.error(parseApiError(error).message),
  });
}

export function useSiteDocuments(
  siteId?: string | null,
  page = 1,
  enabled = true,
  siteWideOnly = false,
  folderId?: string | null,
  rootOnly = false,
  search = "",
) {
  return useQuery({
    queryKey: documentKeys.sitePage(
      siteId,
      page,
      siteWideOnly,
      folderId,
      rootOnly,
      search,
    ),
    queryFn: ({ signal }) =>
      documentsApi.listSite(
        siteId!,
        {
          page,
          page_size: SITE_DOCUMENT_PAGE_SIZE,
          site_wide_only: siteWideOnly,
          folder_id: folderId ?? undefined,
          root_only: rootOnly,
          search: search || undefined,
        },
        signal,
      ),
    enabled: Boolean(siteId && enabled),
    retry: false,
  });
}

export function useDocumentTemplates(
  siteId: string | undefined,
  enabled: boolean,
) {
  return useQuery({
    queryKey: documentKeys.templates(siteId),
    queryFn: ({ signal }) => documentsApi.listTemplates(siteId!, signal),
    enabled: Boolean(siteId && enabled),
    retry: false,
  });
}

export function usePlaceDocuments(placeId?: string | null, page = 1) {
  return useQuery({
    queryKey: documentKeys.placePage(placeId, page),
    queryFn: () => documentsApi.listPlace(placeId!, { page, page_size: 50 }),
    enabled: Boolean(placeId),
    retry: false,
  });
}

export function useDocumentPlaceOptions(siteId?: string | null) {
  return useQuery({
    queryKey: [...documentKeys.site(siteId), "place-options"] as const,
    queryFn: () => placesApi.tree(siteId!),
    enabled: Boolean(siteId),
    select: (roots): Array<{ id: string; name: string }> => {
      const places: Array<{ id: string; name: string }> = [];
      const visit = (nodes: PlaceTreeNode[]) => {
        for (const place of nodes) {
          places.push({ id: place.id, name: place.name });
          if (place.children.length) visit(place.children);
        }
      };
      visit(roots);
      return places.sort((left, right) => left.name.localeCompare(right.name));
    },
  });
}

export function useDocumentAcknowledgements(
  siteId: string,
  documentId: string,
  page: number,
) {
  return useQuery({
    queryKey: documentKeys.acknowledgements(siteId, documentId, page),
    queryFn: () =>
      documentsApi.acknowledgements(siteId, documentId, {
        page,
        page_size: 100,
      }),
    retry: false,
  });
}

export function useUploadDocument(siteId: string) {
  return useMutation({
    mutationFn: ({
      file,
      onProgress,
    }: {
      file: File;
      onProgress?: (percent: number) => void;
    }) => documentsApi.upload(siteId, file, onProgress),
    onError: (error) => toast.error(parseApiError(error).message),
  });
}

export function useCreateDocument(siteId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: DocumentCreateInput) =>
      documentsApi.create(siteId, body),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: documentKeys.site(siteId) });
      toast.success("Document added to the library");
    },
    onError: (error) => toast.error(parseApiError(error).message),
  });
}

export function useUpdateDocument(siteId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: DocumentUpdateInput }) =>
      documentsApi.update(siteId, id, body),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: documentKeys.all });
      toast.success("Document updated");
    },
    onError: (error) => toast.error(parseApiError(error).message),
  });
}

export function useUpdateDocuments(siteId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: DocumentBulkUpdateInput) =>
      documentsApi.updateMany(siteId, body),
    onSuccess: async ({ affected_count }) => {
      await client.invalidateQueries({ queryKey: documentKeys.all });
      toast.success(`${affected_count} documents updated`);
    },
    onError: (error) => toast.error(parseApiError(error).message),
  });
}

export function useDeleteDocument(siteId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => documentsApi.delete(siteId, id),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: documentKeys.site(siteId) });
      toast.success("Document deleted");
    },
    onError: (error) => toast.error(parseApiError(error).message),
  });
}

export function useDeleteDocuments(siteId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (documentIds: string[]) =>
      documentsApi.deleteMany(siteId, documentIds),
    onSuccess: async ({ affected_count }) => {
      await client.invalidateQueries({ queryKey: documentKeys.all });
      toast.success(`${affected_count} documents deleted`);
    },
    onError: (error) => toast.error(parseApiError(error).message),
  });
}

export function useAcknowledgeDocument(placeId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (documentId: string) =>
      documentsApi.acknowledge(placeId, documentId),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: documentKeys.place(placeId) });
      toast.success("Acknowledgement recorded");
    },
    onError: (error) => toast.error(parseApiError(error).message),
  });
}
