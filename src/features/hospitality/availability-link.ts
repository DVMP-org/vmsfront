/** Build a shareable availability URL from the dates and room in the current task. */
export function availabilityHref({
  from,
  to,
  room,
}: {
  from?: string | null;
  to?: string | null;
  room?: string | null;
} = {}) {
  const params = new URLSearchParams();
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  if (room?.trim()) params.set("room", room.trim());
  const query = params.toString();
  return `/admin/hospitality/calendar${query ? `?${query}` : ""}`;
}
