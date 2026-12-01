import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard, MessageSquare, ListChecks, PhoneCall, BarChart3,
  ShieldCheck, Target, Calendar, GraduationCap, Receipt, KeyRound,
  Cpu, UserCog, Wallet, Flag, FileSpreadsheet, UserCircle2,
  Ticket, BookOpen, Star, Clock, Car, Timer, TrendingUp, LineChart,
} from "lucide-react";

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Extra words the command palette should match on. */
  keywords?: string[];
  /** Short hint shown in the palette. */
  hint?: string;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Case work",
    items: [
      { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, keywords: ["home", "overview", "kpi"], hint: "Support overview" },
      { to: "/tickets", label: "Tickets", icon: Ticket, keywords: ["case", "queue", "sla", "queries"], hint: "Ticket queue" },
      { to: "/queries", label: "Client Queries", icon: MessageSquare, keywords: ["legacy", "query"], hint: "Legacy query register" },
      { to: "/actions", label: "Actions", icon: ListChecks, keywords: ["task", "todo"], hint: "Action list" },
      { to: "/calls", label: "Call Log", icon: PhoneCall, keywords: ["phone", "twilio", "voip"], hint: "Inbound / outbound calls" },
    ],
  },
  {
    label: "Knowledge & quality",
    items: [
      { to: "/admin/faq", label: "Knowledge Base", icon: BookOpen, keywords: ["faq", "help", "article"], hint: "Published answers" },
      { to: "/admin/feedback", label: "Feedback", icon: Star, keywords: ["csat", "rating", "survey"], hint: "Customer ratings" },
      { to: "/admin/sla", label: "SLA Settings", icon: Clock, keywords: ["deadline", "timeframe", "escalation"], hint: "Status timeframes" },
    ],
  },
  {
    label: "Insight",
    items: [
      { to: "/reports", label: "Reports", icon: LineChart, keywords: ["analytics", "chart", "graph", "trend", "volume"], hint: "Cross-module analytics" },
      { to: "/performance", label: "Performance", icon: BarChart3, keywords: ["metrics", "targets", "staff"], hint: "Employee metrics" },
      { to: "/objectives", label: "Objectives", icon: Target, keywords: ["goals", "okr", "progress"], hint: "Goal tracking" },
      { to: "/flagships", label: "Flagships", icon: Flag, keywords: ["initiative", "milestone"], hint: "Key initiatives" },
    ],
  },
  {
    label: "People",
    items: [
      { to: "/employees", label: "Employees", icon: UserCog, keywords: ["staff", "directory", "team"], hint: "Staff directory" },
      { to: "/meetings", label: "Meetings", icon: Calendar, keywords: ["diary", "agenda", "minutes"], hint: "Meeting schedule" },
      { to: "/training", label: "Training", icon: GraduationCap, keywords: ["course", "certificate", "compliance"], hint: "Training records" },
      { to: "/claims", label: "Claims", icon: Receipt, keywords: ["expense", "reimbursement", "payment"], hint: "Expense claims & cycles" },
      { to: "/travel", label: "Travel Claims", icon: Car, keywords: ["mileage", "distance", "km"], hint: "Travel & mileage" },
      { to: "/timesheets", label: "Timesheets", icon: Timer, keywords: ["hours", "clock", "time"], hint: "Time tracking" },
    ],
  },
  {
    label: "Office & assets",
    items: [
      { to: "/budget", label: "Budget", icon: Wallet, keywords: ["spend", "allocated", "finance"], hint: "Budget items" },
      { to: "/ict", label: "ICT Assets", icon: Cpu, keywords: ["hardware", "inventory", "warranty"], hint: "Asset register" },
      { to: "/credentials", label: "Credentials", icon: KeyRound, keywords: ["logins", "systems", "accounts"], hint: "System access register" },
      { to: "/registers", label: "Registers", icon: FileSpreadsheet, keywords: ["log", "record"], hint: "General registers" },
    ],
  },
  {
    label: "Governance",
    items: [
      { to: "/audit", label: "Audit Trail", icon: ShieldCheck, keywords: ["log", "history", "who changed"], hint: "Every change, with diffs" },
      { to: "/profile", label: "My Profile", icon: UserCircle2, keywords: ["account", "whatsapp", "me"], hint: "Your details" },
    ],
  },
];

export const ALL_NAV_ITEMS: Array<NavItem & { group: string }> = NAV_GROUPS.flatMap((group) =>
  group.items.map((item) => ({ ...item, group: group.label })),
);

/** True when `pathname` is the item's route or lives beneath it. */
export function isNavActive(pathname: string, to: string): boolean {
  return pathname === to || pathname.startsWith(`${to}/`);
}
