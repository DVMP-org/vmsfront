export type SiteMediaKind = "all" | "images" | "documents";

export interface SiteMedia {
  id: string;
  file_id: string;
  kind: "image" | "document";
  document_id: string | null;
  site_id: string;
  place_id: string | null;
  folder_id: string | null;
  entity_type: string;
  entity_id: string;
  category: string;
  title: string;
  original_name: string;
  mime_type: string;
  size_bytes: number;
  is_public: boolean;
  is_primary: boolean;
  caption: string | null;
  uploaded_at: string;
  uploaded_by_name: string | null;
  url: string;
  thumbnail_url: string;
}

export interface SiteMediaPage {
  items: SiteMedia[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}
