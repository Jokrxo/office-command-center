import { useMemo, useState } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { NAV_GROUPS, isNavActive } from "@/lib/nav";
import { Building2, ChevronDown, LogOut, Search } from "lucide-react";

/** Sidebar body, shared by the desktop rail and the mobile sheet. */
export function SidebarContent({
  onNavigate,
  onOpenSearch,
}: {
  onNavigate?: () => void;
  onOpenSearch?: () => void;
}) {
  const loc = useLocation();
  const { user, roles, signOut } = useAuth();

  const initialCollapsed = useMemo(() => {
    // Collapse nothing by default, but keep "Office & assets" tucked away on
    // first paint when the user is somewhere else — less noise, same reach.
    const collapsed: Record<string, boolean> = {};
    for (const g of NAV_GROUPS) {
      if (g.label === "Office & assets") {
        const active = g.items.some((i) => isNavActive(loc.pathname, i.to));
        collapsed[g.label] = !active;
      }
    }
    return collapsed;
  }, [loc.pathname]);

  const [collapsed, setCollapsed] = useState<Record<string, boolean>>(initialCollapsed);

  const toggle = (label: string) =>
    setCollapsed((prev) => ({ ...prev, [label]: !prev[label] }));

  return (
    <>
      <div className="px-5 py-4 border-b border-sidebar-border">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-lg bg-gradient-to-br from-primary-glow to-primary flex items-center justify-center shadow-md ring-1 ring-white/10">
            <Building2 className="h-4 w-4 text-white" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold tracking-tight truncate">Stella Lumen</div>
            <div className="text-[10px] uppercase tracking-wider text-sidebar-foreground/50 font-medium">
              Office Operations
            </div>
          </div>
        </div>

        {onOpenSearch && (
          <button
            type="button"
            onClick={onOpenSearch}
            className="mt-3 w-full flex items-center gap-2 rounded-md border border-sidebar-border/80 bg-black/10 px-2.5 py-1.5 text-xs text-sidebar-foreground/60 hover:text-white hover:bg-sidebar-accent/60 transition-colors"
          >
            <Search className="h-3.5 w-3.5" />
            <span className="flex-1 text-left">Jump to…</span>
            <kbd className="rounded border border-sidebar-border px-1 py-0.5 text-[10px] leading-none">⌘K</kbd>
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-2 py-3 space-y-1">
        {NAV_GROUPS.map((group) => {
          const isCollapsed = collapsed[group.label] ?? false;
          const hasActive = group.items.some((i) => isNavActive(loc.pathname, i.to));
          return (
            <div key={group.label} className="pb-1">
              <button
                type="button"
                onClick={() => toggle(group.label)}
                aria-expanded={!isCollapsed}
                className="w-full flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[10px] uppercase tracking-wider font-semibold text-sidebar-foreground/45 hover:text-sidebar-foreground/80 transition-colors"
              >
                <ChevronDown
                  className={`h-3 w-3 transition-transform ${isCollapsed ? "-rotate-90" : ""}`}
                />
                <span className="flex-1 text-left">{group.label}</span>
                {hasActive && <span className="h-1.5 w-1.5 rounded-full bg-primary-glow" />}
              </button>

              {!isCollapsed && (
                <ul className="space-y-0.5 mt-0.5">
                  {group.items.map((item) => {
                    const active = isNavActive(loc.pathname, item.to);
                    const Icon = item.icon;
                    return (
                      <li key={item.to}>
                        <Link
                          to={item.to}
                          onClick={onNavigate}
                          className={`group flex items-center gap-3 px-3 py-1.5 rounded-md text-sm transition-colors relative ${
                            active
                              ? "bg-sidebar-accent text-white font-medium"
                              : "text-sidebar-foreground/75 hover:bg-sidebar-accent/50 hover:text-white"
                          }`}
                        >
                          {active && (
                            <span className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-r bg-primary-glow" />
                          )}
                          <Icon
                            className={`h-4 w-4 shrink-0 ${
                              active ? "text-primary-glow" : "text-sidebar-foreground/55 group-hover:text-white"
                            }`}
                          />
                          <span className="truncate">{item.label}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </nav>

      <div className="px-3 py-3 border-t border-sidebar-border bg-black/10">
        <div className="px-2 pb-2">
          <div className="text-xs font-medium truncate">{user?.email}</div>
          <div className="text-[10px] text-sidebar-foreground/55 uppercase tracking-wider">
            {roles.join(" · ") || "staff"}
          </div>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => void signOut()}
          className="w-full justify-start text-sidebar-foreground/80 hover:text-white hover:bg-sidebar-accent"
        >
          <LogOut className="h-4 w-4 mr-2" /> Sign out
        </Button>
      </div>
    </>
  );
}

/** Desktop rail. Hidden below md — the mobile sheet in AppLayout takes over. */
export function AppSidebar({ onOpenSearch }: { onOpenSearch?: () => void }) {
  return (
    <aside className="hidden md:flex flex-col w-64 shrink-0 bg-sidebar text-sidebar-foreground border-r border-sidebar-border">
      <SidebarContent onOpenSearch={onOpenSearch} />
    </aside>
  );
}
