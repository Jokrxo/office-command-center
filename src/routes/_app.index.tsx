import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import {
  ResponsiveContainer, PieChart, Pie, Cell, Tooltip, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, LineChart, Line, Legend,
} from "recharts";
import { MessageSquare, ListChecks, PhoneCall, AlertTriangle, TrendingUp, CheckCircle2 } from "lucide-react";

export const Route = createFileRoute("/_app/")({ component: Dashboard });

const STATUS_COLORS: Record<string, string> = {
  new: "oklch(0.45 0.18 264)",
  in_progress: "oklch(0.65 0.15 200)",
  waiting_on_client: "oklch(0.78 0.15 75)",
  resolved: "oklch(0.62 0.15 155)",
  closed: "oklch(0.48 0.02 260)",
};

interface Stats {
  totalQueries: number;
  openQueries: number;
  criticalQueries: number;
  totalActions: number;
  completedActions: number;
  totalCalls: number;
  pendingCalls: number;
  byStatus: Array<{ name: string; value: number }>;
  byPriority: Array<{ name: string; value: number }>;
  callTrend: Array<{ day: string; calls: number }>;
}

function Dashboard() {
  const [s, setS] = useState<Stats | null>(null);

  useEffect(() => { void load(); }, []);

  async function load() {
    const [q, a, c] = await Promise.all([
      supabase.from("queries").select("status,priority"),
      supabase.from("actions").select("status"),
      supabase.from("call_logs").select("response_status,call_datetime"),
    ]);
    const queries = (q.data ?? []) as Array<{ status: string; priority: string }>;
    const actions = (a.data ?? []) as Array<{ status: string }>;
    const calls = (c.data ?? []) as Array<{ response_status: string; call_datetime: string }>;

    const byStatusMap: Record<string, number> = {};
    queries.forEach((x) => (byStatusMap[x.status] = (byStatusMap[x.status] ?? 0) + 1));
    const byPriorityMap: Record<string, number> = {};
    queries.forEach((x) => (byPriorityMap[x.priority] = (byPriorityMap[x.priority] ?? 0) + 1));

    const trendMap: Record<string, number> = {};
    calls.forEach((x) => {
      const d = new Date(x.call_datetime);
      const k = d.toLocaleDateString(undefined, { weekday: "short" });
      trendMap[k] = (trendMap[k] ?? 0) + 1;
    });
    const days = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];

    setS({
      totalQueries: queries.length,
      openQueries: queries.filter((x) => x.status !== "closed" && x.status !== "resolved").length,
      criticalQueries: queries.filter((x) => x.priority === "critical").length,
      totalActions: actions.length,
      completedActions: actions.filter((x) => x.status === "complete").length,
      totalCalls: calls.length,
      pendingCalls: calls.filter((x) => x.response_status?.toLowerCase() !== "complete").length,
      byStatus: Object.entries(byStatusMap).map(([name, value]) => ({ name: name.replace(/_/g, " "), value })),
      byPriority: Object.entries(byPriorityMap).map(([name, value]) => ({ name, value })),
      callTrend: days.map((d) => ({ day: d, calls: trendMap[d] ?? 0 })),
    });
  }

  return (
    <AppLayout title="Dashboard">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <KPI icon={<MessageSquare className="h-5 w-5" />} label="Open Queries" value={s?.openQueries ?? 0} sub={`${s?.totalQueries ?? 0} total`} />
        <KPI icon={<AlertTriangle className="h-5 w-5" />} label="Critical" value={s?.criticalQueries ?? 0} sub="needs attention" tone="destructive" />
        <KPI icon={<ListChecks className="h-5 w-5" />} label="Actions Done" value={s?.completedActions ?? 0} sub={`${s?.totalActions ?? 0} total`} tone="success" />
        <KPI icon={<PhoneCall className="h-5 w-5" />} label="Pending Calls" value={s?.pendingCalls ?? 0} sub={`${s?.totalCalls ?? 0} logged`} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        <Card className="p-5 lg:col-span-1">
          <h3 className="text-sm font-semibold mb-4">Queries by Status</h3>
          <div className="h-64">
            <ResponsiveContainer>
              <PieChart>
                <Pie data={s?.byStatus ?? []} dataKey="value" nameKey="name" innerRadius={50} outerRadius={85} paddingAngle={2}>
                  {(s?.byStatus ?? []).map((_, i) => (
                    <Cell key={i} fill={STATUS_COLORS[(s?.byStatus[i].name ?? "").replace(/ /g, "_")] ?? "oklch(0.55 0.18 260)"} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5 lg:col-span-2">
          <h3 className="text-sm font-semibold mb-4">Call Activity (this week)</h3>
          <div className="h-64">
            <ResponsiveContainer>
              <LineChart data={s?.callTrend ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.92 0.008 255)" />
                <XAxis dataKey="day" fontSize={12} />
                <YAxis fontSize={12} allowDecimals={false} />
                <Tooltip />
                <Line type="monotone" dataKey="calls" stroke="oklch(0.36 0.16 264)" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <Card className="p-5">
        <h3 className="text-sm font-semibold mb-4">Queries by Priority</h3>
        <div className="h-56">
          <ResponsiveContainer>
            <BarChart data={s?.byPriority ?? []}>
              <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.92 0.008 255)" />
              <XAxis dataKey="name" fontSize={12} />
              <YAxis fontSize={12} allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="value" fill="oklch(0.45 0.18 264)" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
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
          <div className="text-xs text-muted-foreground mt-1 flex items-center gap-1"><TrendingUp className="h-3 w-3" />{sub}</div>
        </div>
        <div className={`h-9 w-9 rounded-md bg-accent flex items-center justify-center ${toneClass}`}>{icon ?? <CheckCircle2 className="h-5 w-5" />}</div>
      </div>
    </Card>
  );
}
