export type DocumentCategory =
  "agreement" | "policy" | "receipt" | "identity" | "permit" | "other";

export const DOCUMENT_CATEGORIES: DocumentCategory[] = [
  "agreement",
  "policy",
  "receipt",
  "identity",
  "permit",
  "other",
];

export interface LibraryDocument {
  id: string;
  site_id: string | null;
  place_id: string | null;
  folder_id: string | null;
  file_id: string;
  template_document_id: string | null;
  title: string;
  description: string | null;
  category: DocumentCategory;
  is_template: boolean;
  requires_acknowledgement: boolean;
  expires_on: string | null;
  original_name: string;
  mime_type: string;
  size_bytes: number;
  url: string;
  created_at: string;
  updated_at: string;
  acknowledged: boolean | null;
  acknowledged_at: string | null;
  acknowledgement_count: number | null;
  linked_record_count: number;
}

export interface LibraryDocumentFolder {
  id: string;
  site_id: string;
  parent_folder_id: string | null;
  name: string;
  document_count: number;
  created_at: string;
  updated_at: string;
}

export interface LibraryDocumentFolder {
  id: string;
  site_id: string;
  name: string;
  document_count: number;
  created_at: string;
  updated_at: string;
}

export interface DocumentPage {
  items: LibraryDocument[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  has_next?: boolean;
  has_previous?: boolean;
}

export interface DocumentCreateInput {
  file_id: string;
  title: string;
  description?: string | null;
  category: DocumentCategory;
  place_id?: string | null;
  folder_id?: string | null;
  template_document_id?: string | null;
  is_template?: boolean;
  requires_acknowledgement?: boolean;
  expires_on?: string | null;
}

export interface DocumentUpdateInput {
  file_id?: string;
  title?: string;
  description?: string | null;
  category?: DocumentCategory;
  place_id?: string | null;
  template_document_id?: string | null;
  requires_acknowledgement?: boolean;
  expires_on?: string | null;
  folder_id?: string | null;
}

export interface DocumentBulkUpdateInput {
  document_ids: string[];
  changes: Pick<
    DocumentUpdateInput,
    | "description"
    | "category"
    | "place_id"
    | "folder_id"
    | "requires_acknowledgement"
    | "expires_on"
  >;
}

export interface DocumentBulkMutationResult {
  affected_count: number;
  affected_ids: string[];
}

export interface DocumentAcknowledgement {
  id: string;
  document_id: string;
  file_id: string;
  party_id: string;
  party_name: string;
  acknowledged_at: string;
}

export interface GuestDocumentAcknowledgement {
  id: string;
  document_id: string;
  document_title: string;
  category: DocumentCategory;
  acknowledged_at: string;
}

export interface PartyDocumentAcknowledgement {
  id: string;
  document_id: string;
  document_title: string;
  category: DocumentCategory;
  acknowledged_at: string;
}
