import {
  AlarmClock,
  BarChart3,
  BedDouble,
  BriefcaseBusiness,
  CalendarClock,
  CalendarDays,
  Circle,
  ClipboardList,
  CreditCard,
  FileClock,
  FileText,
  FolderTree,
  Gauge,
  Hammer,
  Inbox,
  LayoutTemplate,
  ListChecks,
  Puzzle,
  Receipt,
  ShieldAlert,
  UserCheck,
  Wrench,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

const PLUGIN_NAVIGATION_ICONS: Record<string, LucideIcon> = {
  "alarm-clock": AlarmClock,
  "bar-chart-3": BarChart3,
  "bed-double": BedDouble,
  "briefcase-business": BriefcaseBusiness,
  "calendar-clock": CalendarClock,
  "calendar-days": CalendarDays,
  "clipboard-list": ClipboardList,
  "credit-card": CreditCard,
  "file-clock": FileClock,
  "file-text": FileText,
  "folder-tree": FolderTree,
  gauge: Gauge,
  hammer: Hammer,
  inbox: Inbox,
  "layout-template": LayoutTemplate,
  "list-checks": ListChecks,
  receipt: Receipt,
  "shield-alert": ShieldAlert,
  "user-check": UserCheck,
  wrench: Wrench,
};

export function pluginSectionIcon(name?: string): LucideIcon {
  return (name && PLUGIN_NAVIGATION_ICONS[name]) || Puzzle;
}

export function pluginMenuIcon(name?: string): LucideIcon {
  return (name && PLUGIN_NAVIGATION_ICONS[name]) || FolderTree;
}

export function pluginRouteIcon(name?: string): LucideIcon {
  return (name && PLUGIN_NAVIGATION_ICONS[name]) || Circle;
}
