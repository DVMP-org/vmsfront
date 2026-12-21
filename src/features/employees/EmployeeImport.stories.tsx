import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { playStorySmoke } from "@/components/ui/storybook-play";

import { EmployeeImportDrawer } from "./EmployeeImportDrawer";

function DrawerStory({ withHistory = false }: { withHistory?: boolean }) {
  const [client] = useState(() => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { staleTime: Infinity, retry: false } },
    });
    if (withHistory) {
      queryClient.setQueryData(
        ["site-employee-imports", "site-harbour", { page: 1, page_size: 5 }],
        {
          items: [
            {
              id: "import-e2e",
              site_id: "site-harbour",
              job_id: "job-e2e",
              file_name: "night-shift.csv",
              requested_by_user_id: "admin-1",
              status: "completed",
              total_rows: 3,
              successful_rows: 2,
              failed_rows: 1,
              results: [],
              error_code: null,
              created_at: "2026-01-01T10:00:00Z",
              updated_at: "2026-01-01T10:00:05Z",
              completed_at: "2026-01-01T10:00:05Z",
            },
          ],
          total: 1,
          page: 1,
          page_size: 5,
          total_pages: 1,
        },
      );
    }
    return queryClient;
  });
  return (
    <QueryClientProvider client={client}>
      <EmployeeImportDrawer
        isOpen
        onClose={() => undefined}
        siteId="site-harbour"
      />
    </QueryClientProvider>
  );
}

const meta = {
  play: playStorySmoke,
  title: "Features/Employees/Employee import",
  component: EmployeeImportDrawer,
  tags: ["autodocs"],
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof EmployeeImportDrawer>;

export default meta;
type Story = StoryObj<typeof meta>;

export const UploadCsv: Story = {
  name: "Upload employee CSV",
  args: {
    isOpen: true,
    onClose: () => undefined,
    siteId: "site-harbour",
  },
  render: () => <DrawerStory />,
};

export const WithImportHistory: Story = {
  name: "Employee CSV import history",
  args: {
    isOpen: true,
    onClose: () => undefined,
    siteId: "site-harbour",
  },
  render: () => <DrawerStory withHistory />,
};
