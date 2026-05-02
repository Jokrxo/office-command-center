import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import {
  ResponsiveContainer, PieChart, Pie, Cell, Tooltip, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Legend,
} from "recharts";
import { Ticket, AlertTriangle, Clock, Star, MessageSquare, BookOpen } from "lucide-react";

export const Route = createFileRoute("/_app/dashboard")({ component: Dashboard });

const STATUS_COLORS: Record<string, string> = {
  new: "oklch(0.45 0.18 264)",
  in_progress: "oklch(0.65 0.15 200)",
  pending: "oklch(0.78 0.15 75)",
  resolved: "oklch(0.62 0.15 155)",
  closed: "oklch(0.48 0.02 260)",
};

interface Stats {
  total: number; open: number; overdue: number; escalated: number;
  avgResolutionHrs: number; avgRating: number; feedbackCount: number;
  byStatus: Array<{ name: string; value: number }>;
  byCategory: Array<{ name: string; value: number }>;
}

function Dashboard() {
  const [s, setS] = useState<Stats | null>(null);

  useEffect(() => { void load(); }, []);

  async function load() {
    const [t, f] = await Promise.all([
      supabase.from("tickets").select("status,category,escalated,created_at,resolved_at,sla_due_at"),
      supabase.from("feedback").select("rating"),
    ]);
    const tickets = (t.data ?? []) as Array<{ status: string; category: string; escalated: boolean; created_at: string; resolved_at: string | null; sla_due_at: string | null }>;
    const feedback = (f.data ?? []) as Array<{ rating: number }>;

    const now = Date.now();
    const open = tickets.filter((x) => !["resolved","closed"].includes(x.status));
    const overdue = open.filter((x) => x.sla_due_at && new Date(x.sla_due_at).getTime() < now).length;
    const resolved = tickets.filter((x) => x.resolved_at);
    const avgRes = resolved.length
      ? resolved.reduce((acc, x) => acc + (new Date(x.resolved_at!).getTime() - new Date(x.created_at).getTime()), 0) / resolved.length / 3600000
      : 0;

    const byStatusMap: Record<string, number> = {};
    tickets.forEach((x) => (byStatusMap[x.status] = (byStatusMap[x.status] ?? 0) + 1));
    const byCatMap: Record<string, number> = {};
    tickets.forEach((x) => (byCatMap[x.category] = (byCatMap[x.category] ?? 0) + 1));

    setS({
      total: tickets.length,
      open: open.length,
      overdue,
      escalated: tickets.filter((x) => x.escalated).length,
      avgResolutionHrs: Math.round(avgRes * 10) / 10,
      avgRating: feedback.length ? Math.round(feedback.reduce((a,x)=>a+x.rating,0)/feedback.length*10)/10 : 0,
      feedbackCount: feedback.length,
      byStatus: Object.entries(byStatusMap).map(([name, value]) => ({ name, value })),
      byCategory: Object.entries(byCatMap).map(([name, value]) => ({ name, value })),
    });
  }

  return (
    <AppLayout title="Support Dashboard">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <KPI icon={<Ticket className="h-5 w-5" />} label="Open Tickets" value={s?.open ?? 0} sub={`${s?.total ?? 0} total`} />
        <KPI icon={<AlertTriangle className="h-5 w-5" />} label="Overdue (SLA)" value={s?.overdue ?? 0} sub={`${s?.escalated ?? 0} escalated`} tone="destructive" />
        <KPI icon={<Clock className="h-5 w-5" />} label="Avg Resolution" value={s?.avgResolutionHrs ?? 0} sub="hours" tone="success" />
        <KPI icon={<Star className="h-5 w-5" />} label="CSAT" value={s?.avgRating ?? 0} sub={`${s?.feedbackCount ?? 0} responses`} tone="success" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        <Card className="p-5">
          <h3 className="text-sm font-semibold mb-4">Tickets by Status</h3>
          <div className="h-64">
            <ResponsiveContainer>
              <PieChart>
                <Pie data={s?.byStatus ?? []} dataKey="value" nameKey="name" innerRadius={50} outerRadius={85} paddingAngle={2}>
                  {(s?.byStatus ?? []).map((_, i) => (
                    <Cell key={i} fill={STATUS_COLORS[s?.byStatus[i].name ?? ""] ?? "oklch(0.55 0.18 260)"} />
                  ))}
                </Pie>
                <Tooltip /><Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="text-sm font-semibold mb-4">Tickets by Category</h3>
          <div className="h-64">
            <ResponsiveContainer>
              <BarChart data={s?.byCategory ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.92 0.008 255)" />
                <XAxis dataKey="name" fontSize={12} />
                <YAxis fontSize={12} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="value" fill="oklch(0.45 0.18 264)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <QuickLink to="/tickets" icon={<Ticket className="h-5 w-5" />} label="Manage Tickets" />
        <QuickLink to="/admin/faq" icon={<BookOpen className="h-5 w-5" />} label="Knowledge Base" />
        <QuickLink to="/admin/feedback" icon={<MessageSquare className="h-5 w-5" />} label="Customer Feedback" />
      </div>
    </AppLayout>
  );
}

function KPI({ icon, label, value, sub, tone }: { icon: React.ReactNode; label: string; value: number; sub: string; tone?: "destructive" | "success" }) {
  const toneClass = tone === "destructive" ? "text-destructive" : tone === "success" ? "text-success" : "text-primary";
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between">
        <div>
          <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{label}</div>
          <div className="text-3xl font-semibold mt-1 tracking-tight">{value}</div>
          <div className="text-xs text-muted-foreground mt-1">{sub}</div>
        </div>
        <div className={`h-9 w-9 rounded-md bg-accent flex items-center justify-center ${toneClass}`}>{icon}</div>
      </div>
    </Card>
  );
}

function QuickLink({ to, icon, label }: { to: string; icon: React.ReactNode; label: string }) {
  return (
    <Link to={to} className="block">
      <Card className="p-5 hover:shadow-md transition-shadow flex items-center gap-3">
        <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">{icon}</div>
        <span className="font-medium text-sm">{label}</span>
      </Card>
    </Link>
  );
}
