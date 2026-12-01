import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { Link, Navigate } from "@tanstack/react-router";
import { AppSidebar, SidebarContent } from "./AppSidebar";
import { CommandPalette } from "./CommandPalette";
import { useAuth } from "@/hooks/useAuth";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Bell, Building2, Menu, Search } from "lucide-react";

export function AppLayout({ title, children }: { title: string; children: ReactNode }) {
  const { user, loading } = useAuth();
  const [now, setNow] = useState(new Date());
  const [navOpen, setNavOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex items-center gap-2 text-muted-foreground text-sm">
          <Building2 className="h-4 w-4 animate-pulse" />
          Loading workspace…
        </div>
      </div>
    );
  }
  if (!user) return <Navigate to="/auth" />;

  const greeting =
    now.getHours() < 12 ? "Good morning" : now.getHours() < 18 ? "Good afternoon" : "Good evening";
  const dateStr = now.toLocaleDateString(undefined, {
    weekday: "long", month: "long", day: "numeric",
  });
  const timeStr = now.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  const initial =
    (user.user_metadata?.full_name as string | undefined)?.[0]?.toUpperCase() ??
    user.email?.[0]?.toUpperCase() ?? "U";

  return (
    <div className="min-h-screen flex bg-muted/30">
      <AppSidebar onOpenSearch={() => setSearchOpen(true)} />

      {/* Mobile navigation */}
      <Sheet open={navOpen} onOpenChange={setNavOpen}>
        <SheetContent side="left" className="p-0 w-72 bg-sidebar text-sidebar-foreground border-sidebar-border flex flex-col">
          <SheetTitle className="sr-only">Workspace navigation</SheetTitle>
          <SidebarContent
            onNavigate={() => setNavOpen(false)}
            onOpenSearch={() => {
              setNavOpen(false);
              setSearchOpen(true);
            }}
          />
        </SheetContent>
      </Sheet>

      <CommandPalette open={searchOpen} onOpenChange={setSearchOpen} />

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 border-b border-border bg-card/95 backdrop-blur sticky top-0 z-20 flex items-center justify-between px-4 sm:px-6 shrink-0 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setNavOpen(true)}
              aria-label="Open navigation"
              className="md:hidden h-9 w-9 rounded-md hover:bg-accent inline-flex items-center justify-center shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium truncate">
                {dateStr} · {timeStr}
              </div>
              <h1 className="text-base font-semibold tracking-tight truncate">{title}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="hidden md:flex items-center gap-2 h-9 w-56 lg:w-72 pl-3 pr-2 rounded-md border border-input bg-background text-sm text-muted-foreground hover:bg-accent/60 transition-colors"
            >
              <Search className="h-4 w-4" />
              <span className="flex-1 text-left">Search the workspace…</span>
              <kbd className="rounded border border-border px-1 py-0.5 text-[10px] leading-none">⌘K</kbd>
            </button>
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search"
              className="md:hidden h-9 w-9 rounded-md hover:bg-accent inline-flex items-center justify-center"
            >
              <Search className="h-4 w-4" />
            </button>

            <Link
              to="/audit"
              aria-label="Open audit trail"
              title="Audit trail"
              className="h-9 w-9 rounded-md hover:bg-accent inline-flex items-center justify-center"
            >
              <Bell className="h-4 w-4" />
            </Link>

            <div className="hidden sm:flex flex-col items-end leading-tight">
              <div className="text-xs font-medium">{greeting}</div>
              <div className="text-[11px] text-muted-foreground truncate max-w-[160px]">
                {user.email}
              </div>
            </div>
            <div className="h-9 w-9 rounded-full bg-gradient-to-br from-primary to-primary-glow text-primary-foreground inline-flex items-center justify-center text-sm font-semibold shadow-sm">
              {initial}
            </div>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
