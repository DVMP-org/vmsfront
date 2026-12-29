const announcementPriorities = ["low", "normal", "high", "urgent"] as const;
export type AnnouncementPriority = (typeof announcementPriorities)[number];

export function announcementTone(
  priority?: string | null,
): AnnouncementPriority {
  const value = (priority ?? "normal") as AnnouncementPriority;
  return announcementPriorities.includes(value) ? value : "normal";
}

export function announcementPriorityRank(priority?: string | null) {
  return announcementPriorities.indexOf(announcementTone(priority));
}
