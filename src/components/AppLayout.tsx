import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { AppSidebar } from "./AppSidebar";
import { useAuth } from "@/hooks/useAuth";
import { Navigate } from "@tanstack/react-router";
import { Bell, Search, Building2 } from "lucide-react";

export function AppLayout({ title, children }: { title: string; children: ReactNode }) {
  const { user, loading } = useAuth();
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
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
  const initial = (user.user_metadata?.full_name as string | undefined)?.[0]?.toUpperCase()
    ?? user.email?.[0]?.toUpperCase() ?? "U";

  return (
    <div className="min-h-screen flex bg-muted/30">
      <AppSidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 border-b border-border bg-card/95 backdrop-blur sticky top-0 z-20 flex items-center justify-between px-6 shrink-0">
          <div className="flex items-center gap-4 min-w-0">
            <div className="min-w-0">
              <div className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">
                {dateStr} · {timeStr}
              </div>
              <h1 className="text-base font-semibold tracking-tight truncate">{title}</h1>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative hidden md:block">
              <Search className="h-4 w-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                placeholder="Search the workspace…"
                className="h-9 w-72 pl-8 pr-3 rounded-md border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring/30"
              />
            </div>
            <button
              aria-label="Notifications"
              className="h-9 w-9 rounded-md hover:bg-accent inline-flex items-center justify-center relative"
            >
              <Bell className="h-4 w-4" />
              <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-destructive" />
            </button>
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
        <main className="flex-1 overflow-y-auto p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
