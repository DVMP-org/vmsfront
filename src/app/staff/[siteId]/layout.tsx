import { RouteGuard } from "@/components/auth/RouteGuard";
import { StaffWorkspaceShell } from "@/features/staff/StaffWorkspaceShell";

export default async function StaffSiteLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ siteId: string }>;
}) {
  const { siteId } = await params;
  return (
    <RouteGuard>
      <StaffWorkspaceShell siteId={siteId}>{children}</StaffWorkspaceShell>
    </RouteGuard>
  );
}
