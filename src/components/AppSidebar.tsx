import { Link, useLocation } from "@tanstack/react-router";
import {
  LayoutDashboard, MessageSquare, ListChecks, PhoneCall, BarChart3,
  ShieldCheck, Target, Calendar, GraduationCap, Receipt, KeyRound,
  Cpu, UserCog, Wallet, Flag, FileSpreadsheet, LogOut, Building2,
  Ticket, BookOpen, Star, Clock, Car, Timer, UserCircle2, Mic,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";

const groups: Array<{ label: string; items: Array<{ to: string; icon: typeof LayoutDashboard; label: string }> }> = [
  {
    label: "Support",
    items: [
      { to: "/dashboard", icon: LayoutDashboard, label: "Dashboard" },
      { to: "/tickets", icon: Ticket, label: "Tickets" },
      { to: "/admin/faq", icon: BookOpen, label: "Knowledge Base" },
      { to: "/admin/feedback", icon: Star, label: "Feedback" },
      { to: "/admin/sla", icon: Clock, label: "SLA Settings" },
    ],
  },
  {
    label: "Workspace",
    items: [
      { to: "/queries", icon: MessageSquare, label: "Queries (legacy)" },
      { to: "/actions", icon: ListChecks, label: "Actions" },
      { to: "/calls", icon: PhoneCall, label: "Call Log" },
      { to: "/voice-test", icon: Mic, label: "PersonaPlex Voice Test" },
    ],
  },
  {
    label: "Performance",
    items: [
      { to: "/performance", icon: BarChart3, label: "Performance" },
      { to: "/objectives", icon: Target, label: "Objectives" },
      { to: "/flagships", icon: Flag, label: "Flagships" },
    ],
  },
  {
    label: "People",
    items: [
      { to: "/employees", icon: UserCog, label: "Employees" },
      { to: "/meetings", icon: Calendar, label: "Meetings" },
      { to: "/training", icon: GraduationCap, label: "Training" },
      { to: "/claims", icon: Receipt, label: "Claims" },
      { to: "/travel", icon: Car, label: "Travel Claims" },
      { to: "/timesheets", icon: Timer, label: "Timesheets" },
    ],
  },
  {
    label: "Office",
    items: [
      { to: "/budget", icon: Wallet, label: "Budget" },
      { to: "/ict", icon: Cpu, label: "ICT Assets" },
      { to: "/credentials", icon: KeyRound, label: "Credentials" },
      { to: "/registers", icon: FileSpreadsheet, label: "Registers" },
    ],
  },
  {
    label: "Governance",
    items: [
      { to: "/audit", icon: ShieldCheck, label: "Audit Trail" },
    ],
  },
  {
    label: "Account",
    items: [
      { to: "/profile", icon: UserCircle2, label: "My Profile" },
    ],
  },
];

export function AppSidebar() {
  const loc = useLocation();
  const { user, roles, signOut } = useAuth();

  return (
    <aside className="hidden md:flex flex-col w-64 shrink-0 bg-sidebar text-sidebar-foreground border-r border-sidebar-border">
      <div className="px-5 py-4 border-b border-sidebar-border">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-lg bg-gradient-to-br from-primary-glow to-primary flex items-center justify-center shadow-md ring-1 ring-white/10">
            <Building2 className="h-4 w-4 text-white" />
          </div>
          <div>
            <div className="text-sm font-semibold tracking-tight">Stella Lumen</div>
            <div className="text-[10px] uppercase tracking-wider text-sidebar-foreground/50 font-medium">
              Office Operations
            </div>
          </div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 py-4 space-y-5">
        {groups.map((g) => (
          <div key={g.label}>
            <div className="px-3 mb-1.5 text-[10px] uppercase tracking-wider text-sidebar-foreground/45 font-semibold">
              {g.label}
            </div>
            <ul className="space-y-0.5">
              {g.items.map((it) => {
                const active = loc.pathname === it.to;
                const Icon = it.icon;
                return (
                  <li key={it.to}>
                    <Link
                      to={it.to}
                      className={`group flex items-center gap-3 px-3 py-1.5 rounded-md text-sm transition-colors relative ${
                        active
                          ? "bg-sidebar-accent text-white font-medium"
                          : "text-sidebar-foreground/75 hover:bg-sidebar-accent/50 hover:text-white"
                      }`}
                    >
                      {active && (
                        <span className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-r bg-primary-glow" />
                      )}
                      <Icon className={`h-4 w-4 ${active ? "text-primary-glow" : "text-sidebar-foreground/55 group-hover:text-white"}`} />
                      {it.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="px-3 py-3 border-t border-sidebar-border bg-black/10">
        <div className="px-2 pb-2">
          <div className="text-xs font-medium truncate">{user?.email}</div>
          <div className="text-[10px] text-sidebar-foreground/55 uppercase tracking-wider">
            {roles.join(" · ") || "staff"}
          </div>
        </div>
        <Button
          variant="ghost" size="sm" onClick={signOut}
          className="w-full justify-start text-sidebar-foreground/80 hover:text-white hover:bg-sidebar-accent"
        >
          <LogOut className="h-4 w-4 mr-2" /> Sign out
        </Button>
      </div>
    </aside>
  );
}
