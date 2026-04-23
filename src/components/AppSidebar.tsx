import { Link, useLocation } from "@tanstack/react-router";
import {
  LayoutDashboard, MessageSquare, ListChecks, PhoneCall, BarChart3,
  ShieldCheck, Target, Calendar, GraduationCap, Receipt, KeyRound,
  Cpu, UserCog, Wallet, Flag, FileSpreadsheet, LogOut,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";

const groups: Array<{ label: string; items: Array<{ to: string; icon: typeof LayoutDashboard; label: string }> }> = [
  {
    label: "Overview",
    items: [
      { to: "/", icon: LayoutDashboard, label: "Dashboard" },
      { to: "/queries", icon: MessageSquare, label: "Queries" },
      { to: "/actions", icon: ListChecks, label: "Actions" },
      { to: "/calls", icon: PhoneCall, label: "Call Log" },
      { to: "/performance", icon: BarChart3, label: "Performance" },
      { to: "/audit", icon: ShieldCheck, label: "Audit Trail" },
    ],
  },
  {
    label: "Operations",
    items: [
      { to: "/objectives", icon: Target, label: "Objectives" },
      { to: "/meetings", icon: Calendar, label: "Meetings" },
      { to: "/training", icon: GraduationCap, label: "Training" },
      { to: "/claims", icon: Receipt, label: "Claims" },
      { to: "/credentials", icon: KeyRound, label: "Credentials" },
      { to: "/ict", icon: Cpu, label: "ICT" },
      { to: "/employees", icon: UserCog, label: "Employees" },
      { to: "/budget", icon: Wallet, label: "Budget" },
      { to: "/flagships", icon: Flag, label: "Flagships" },
      { to: "/registers", icon: FileSpreadsheet, label: "Registers" },
    ],
  },
];

export function AppSidebar() {
  const loc = useLocation();
  const { user, roles, signOut } = useAuth();

  return (
    <aside className="hidden md:flex flex-col w-64 shrink-0 bg-sidebar text-sidebar-foreground border-r border-sidebar-border">
      <div className="px-5 py-5 border-b border-sidebar-border">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-md bg-primary-glow flex items-center justify-center font-bold text-primary-foreground">SL</div>
          <div>
            <div className="text-sm font-semibold tracking-tight">Stella Lumen</div>
            <div className="text-[11px] text-sidebar-foreground/60">Office Operations</div>
          </div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 py-4 space-y-6">
        {groups.map((g) => (
          <div key={g.label}>
            <div className="px-3 mb-2 text-[10px] uppercase tracking-wider text-sidebar-foreground/50 font-semibold">{g.label}</div>
            <ul className="space-y-0.5">
              {g.items.map((it) => {
                const active = loc.pathname === it.to;
                const Icon = it.icon;
                return (
                  <li key={it.to}>
                    <Link
                      to={it.to}
                      className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors ${
                        active
                          ? "bg-sidebar-accent text-white font-medium"
                          : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-white"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      {it.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="px-3 py-3 border-t border-sidebar-border">
        <div className="px-2 pb-2">
          <div className="text-xs font-medium truncate">{user?.email}</div>
          <div className="text-[10px] text-sidebar-foreground/60 uppercase tracking-wider">{roles.join(" · ") || "no role"}</div>
        </div>
        <Button variant="ghost" size="sm" onClick={signOut} className="w-full justify-start text-sidebar-foreground/80 hover:text-white hover:bg-sidebar-accent">
          <LogOut className="h-4 w-4 mr-2" /> Sign out
        </Button>
      </div>
    </aside>
  );
}
