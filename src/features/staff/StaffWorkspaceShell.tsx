"use client";

import { useState } from "react";
import type { ReactNode } from "react";

import { Header } from "@/components/layout/Header";
import { Drawer } from "@/components/ui/Drawer";

import {
  StaffSidebar,
  StaffSidebarSkeleton,
  StaffSidebarUnavailable,
} from "./StaffSidebar";
import { useStaffContext } from "./queries";

export function StaffWorkspaceShell({
  siteId,
  children,
}: {
  siteId: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const context = useStaffContext(siteId);
  const sidebar = context.data ? (
    <StaffSidebar context={context.data} onNavigate={() => setOpen(false)} />
  ) : context.isError ? (
    <StaffSidebarUnavailable />
  ) : (
    <StaffSidebarSkeleton />
  );

  return (
    <div className="min-h-screen bg-[var(--vms-canvas)] text-[var(--vms-ink)]">
      <Header
        type="select"
        onMenuClick={() => setOpen(true)}
        sidebarOpen={open}
        logoHref="/?lobby=1"
      />
      <div className="lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
        <aside className="sticky top-14 hidden h-[calc(100dvh-56px)] overflow-y-auto border-r border-[var(--vms-line)] bg-[var(--vms-surface)] lg:block">
          {!open && sidebar}
        </aside>
        <main
          id="staff-workspace-content"
          className="min-w-0 px-4 py-5 sm:px-6 lg:px-8 lg:py-7"
        >
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
      <Drawer
        isOpen={open}
        onClose={() => setOpen(false)}
        title="Staff workspace"
        side="left"
        className="max-w-[17rem]"
        contentClassName="p-0 overflow-y-auto"
      >
        {sidebar}
      </Drawer>
    </div>
  );
}
