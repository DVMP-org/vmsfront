import type { PluginPageProps, PluginWidgetProps } from "@dvmp-org/plugin-sdk";
import type { ComponentType } from "react";
import { WorkOrderDetailPage } from "./pages/WorkOrderDetailPage";
import { WorkOrdersPage } from "./pages/WorkOrdersPage";
import { WorkOrderSummaryWidget } from "./widgets/WorkOrderSummaryWidget";
import { MyWorkWidget, WorkOrdersWidget } from "./widgets/WorkOrdersWidget";
import type { FrontendPlugin } from "@/types/plugin";

const manifest = {
  name: "enfold-work-management",
  title: "Enfold Work Management",
  version: "0.1.6",
  frontend: { basePath: "/enfold-work-management" },
};

const plugin: FrontendPlugin = {
  manifest,
  adminRoutes: [],
  residentRoutes: [],
  contributions: {
    routes: {
      "enfold-work-management.work-orders":
        WorkOrdersPage as ComponentType<PluginPageProps>,
      "enfold-work-management.work-order-detail":
        WorkOrderDetailPage as ComponentType<PluginPageProps>,
    },
    widgets: {
      "enfold-work-management.attention":
        WorkOrdersWidget as ComponentType<PluginWidgetProps>,
      "enfold-work-management.my_work":
        MyWorkWidget as ComponentType<PluginWidgetProps>,
      "enfold-work-management.work_order_summary":
        WorkOrderSummaryWidget as ComponentType<PluginWidgetProps>,
      "enfold-work-management.work_order_pulse":
        WorkOrderSummaryWidget as ComponentType<PluginWidgetProps>,
    },
  },
};

export default plugin;
