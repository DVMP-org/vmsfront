export interface PlaceRoute {
  id?: string;
  action?: "new" | "edit" | "move";
  parentId?: string;
}
