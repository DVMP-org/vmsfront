import { StaffSettingsScreen } from "@/features/staff/StaffSettingsScreen";

export default async function StaffSettingsPage({
  params,
}: {
  params: Promise<{ siteId: string }>;
}) {
  const { siteId } = await params;
  return <StaffSettingsScreen siteId={siteId} />;
}
