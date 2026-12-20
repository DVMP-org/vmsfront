import { SiteStaffWorkspace } from "@/features/staff/SiteStaffWorkspace";

export default async function StaffWorkspacePage({
  params,
}: {
  params: Promise<{ siteId: string }>;
}) {
  const { siteId } = await params;
  return <SiteStaffWorkspace siteId={siteId} />;
}
