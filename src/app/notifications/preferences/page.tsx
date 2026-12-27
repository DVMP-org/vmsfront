"use client";

import { RouteGuard } from "@/components/auth/RouteGuard";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Header } from "@/components/layout/Header";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAdminProfile } from "@/hooks/use-admin-profile";
import { NotificationPreferencesPanel } from "@/features/notifications/NotificationPreferencesPanel";

export default function NotificationPreferencesPage() {
  const admin = useAdminProfile();
  const content = (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <PageHeader
        eyebrow="Account settings"
        title="Notification preferences"
        description="Manage optional visitor access alerts for this organization. Site and Organization policies still govern required operational messages."
      />
      <NotificationPreferencesPanel />
    </div>
  );

  return (
    <RouteGuard>
      {admin ? (
        <DashboardLayout type="admin">{content}</DashboardLayout>
      ) : (
        <div className="min-h-screen bg-background">
          <Header type="auth" />
          <main className="px-4 py-10 sm:px-6 lg:px-8">{content}</main>
        </div>
      )}
    </RouteGuard>
  );
}
