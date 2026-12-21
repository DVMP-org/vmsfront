import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { playStorySmoke } from "@/components/ui/storybook-play";

import { EmployeeImportDrawer } from "./EmployeeImportDrawer";

function DrawerStory() {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { staleTime: Infinity, retry: false } },
      }),
  );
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
