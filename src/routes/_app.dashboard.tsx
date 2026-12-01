import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import {
  ResponsiveContainer, PieChart, Pie, Cell, Tooltip, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Legend, AreaChart, Area,
} from "recharts";
import {
  Ticket, AlertTriangle, Clock, Star, MessageSquare, BookOpen, ShieldCheck,
  Gauge, Users, TrendingUp, Receipt, Car, ListChecks, Cpu, ArrowUpRight,
} from "lucide-react";
import { differenceInHours, format, startOfDay, subDays } from "date-fns";

export const Route = createFileRoute("/_app/dashboard")({ component: Dashboard });

const STATUS_COLORS: Record<string, string> = {
  new: "oklch(0.45 0.18 264)",
  in_progress: "oklch(0.65 0.15 200)",
  pending: "oklch(0.78 0.15 75)",
  resolved: "oklch(0.62 0.15 155)",
  closed: "oklch(0.48 0.02 260)",
};

interface TicketRow {
  status: string;
  category: string;
  priority: string;
  escalated: boolean;
  created_at: string;
  resolved_at: string | null;
  sla_due_at: string | null;
  assigned_to_email: string | null;
  customer_name: string;
}

interface Stats {
  total: number;
  open: number;
  overdue: number;
  escalated: number;
  avgResolutionHrs: number;
  slaMet: number;
  slaMeasured: number;
  avgRating: number;
  feedbackCount: number;
  byStatus: Array<{ name: string; value: number }>;
  byCategory: Array<{ name: string; value: number }>;
  csat: Array<{ name: string; value: number }>;
  volume: Array<{ day: string; created: number; resolved: number }>;
  ageing: Array<{ name: string; value: number }>;
  workload: Array<{ name: string; value: number }>;
}

interface Pulse {
  claimsAwaitingManagement: number;
  claimsReadyToPay: number;
  travelPayable: number;
  actionsOverdue: number;
  warrantiesExpiring: number;
}

const OPEN_STATUSES = ["new", "in_progress", "pending"];

function Dashboard() {
  const [s, setS] = useState<Stats | null>(null);
  const [pulse, setPulse] = useState<Pulse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { void load(); }, []);

  async function load() {
    setLoading(true);
    const [t, f, claims, travel, actions, assets] = await Promise.all([
      supabase
        .from("tickets")
        .select("status,category,priority,escalated,created_at,resolved_at,sla_due_at,assigned_to_email,customer_name"),
      supabase.from("feedback").select("rating"),
      supabase.from("claims").select("status,amount,management_approved,admin_authorised"),
      supabase.from("travel_claims").select("paid,management_approved,admin_authorised,amount"),
      supabase.from("actions").select("status,due_date"),
      supabase.from("ict_assets").select("warranty_expires"),
    ]);

    const tickets = (t.data ?? []) as TicketRow[];
    const feedback = (f.data ?? []) as Array<{ rating: number }>;
    const now = Date.now();

    const open = tickets.filter((x) => OPEN_STATUSES.includes(x.status));
    const overdue = open.filter((x) => x.sla_due_at && new Date(x.sla_due_at).getTime() < now);
    const resolved = tickets.filter((x) => x.resolved_at);
    const avgRes = resolved.length
      ? resolved.reduce((acc, x) => acc + (new Date(x.resolved_at!).getTime() - new Date(x.created_at).getTime()), 0) /
        resolved.length / 3600000
      : 0;

    const measured = resolved.filter((x) => x.sla_due_at);
    const slaMet = measured.filter((x) => new Date(x.resolved_at!) <= new Date(x.sla_due_at!)).length;

    const byStatusMap: Record<string, number> = {};
    tickets.forEach((x) => (byStatusMap[x.status] = (byStatusMap[x.status] ?? 0) + 1));
    const byCatMap: Record<string, number> = {};
    tickets.forEach((x) => (byCatMap[x.category] = (byCatMap[x.category] ?? 0) + 1));

    // 14-day volume: created vs resolved
    const volume: Array<{ day: string; created: number; resolved: number }> = [];
    for (let i = 13; i >= 0; i--) {
      const day = startOfDay(subDays(new Date(), i));
      const next = new Date(day.getTime() + 86400000);
      volume.push({
        day: format(day, "d MMM"),
        created: tickets.filter((x) => new Date(x.created_at) >= day && new Date(x.created_at) < next).length,
        resolved: tickets.filter((x) => x.resolved_at && new Date(x.resolved_at) >= day && new Date(x.resolved_at) < next).length,
      });
    }

    // Ageing buckets for open tickets
    const bucket = (hrs: number) =>
      hrs < 24 ? "< 1 day" : hrs < 72 ? "1–3 days" : hrs < 168 ? "3–7 days" : "> 7 days";
    const ageingMap: Record<string, number> = { "< 1 day": 0, "1–3 days": 0, "3–7 days": 0, "> 7 days": 0 };
    open.forEach((x) => {
      ageingMap[bucket(differenceInHours(new Date(), new Date(x.created_at)))] += 1;
    });

    // Workload: open tickets per assignee
    const workloadMap: Record<string, number> = {};
    open.forEach((x) => {
      const key = x.assigned_to_email?.trim() || "Unassigned";
      workloadMap[key] = (workloadMap[key] ?? 0) + 1;
    });
    const workload = Object.entries(workloadMap)
      .map(([name, value]) => ({ name: name.split("@")[0], value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 8);

    const csatMap: Record<string, number> = { "1★": 0, "2★": 0, "3★": 0, "4★": 0, "5★": 0 };
    feedback.forEach((x) => {
      const key = `${x.rating}★`;
      if (key in csatMap) csatMap[key] += 1;
    });

    setS({
      total: tickets.length,
      open: open.length,
      overdue: overdue.length,
      escalated: tickets.filter((x) => x.escalated).length,
      avgResolutionHrs: Math.round(avgRes * 10) / 10,
      slaMet,
      slaMeasured: measured.length,
      avgRating: feedback.length ? Math.round((feedback.reduce((a, x) => a + x.rating, 0) / feedback.length) * 10) / 10 : 0,
      feedbackCount: feedback.length,
      byStatus: Object.entries(byStatusMap).map(([name, value]) => ({ name, value })),
      byCategory: Object.entries(byCatMap).map(([name, value]) => ({ name, value })),
      csat: Object.entries(csatMap).map(([name, value]) => ({ name, value })),
      volume,
      ageing: Object.entries(ageingMap).map(([name, value]) => ({ name, value })),
      workload,
    });

    const claimRows = (claims.data ?? []) as Array<{
      status: string; amount: number | null; management_approved: boolean; admin_authorised: boolean;
    }>;
    const travelRows = (travel.data ?? []) as Array<{
      paid: boolean; management_approved: boolean; admin_authorised: boolean; amount: number | null;
    }>;
    const actionRows = (actions.data ?? []) as Array<{ status: string; due_date: string | null }>;
    const assetRows = (assets.data ?? []) as Array<{ warranty_expires: string | null }>;
    const in60 = Date.now() + 60 * 86400000;

    setPulse({
      claimsAwaitingManagement: claimRows.filter((c) => !c.management_approved && c.status !== "rejected").length,
      claimsReadyToPay: claimRows.filter(
        (c) => c.management_approved && c.admin_authorised && c.status !== "paid" && c.status !== "rejected",
      ).length,
      travelPayable: travelRows
        .filter((c) => !c.paid && c.management_approved && c.admin_authorised)
        .reduce((a, c) => a + (c.amount ?? 0), 0),
      actionsOverdue: actionRows.filter(
        (a) => a.due_date && new Date(a.due_date).getTime() < Date.now() && a.status !== "complete",
      ).length,
      warrantiesExpiring: assetRows.filter(
        (a) => a.warranty_expires && new Date(a.warranty_expires).getTime() < in60 && new Date(a.warranty_expires).getTime() > Date.now(),
      ).length,
    });
    setLoading(false);
  }

  const slaPct = useMemo(() => {
    if (!s || !s.slaMeasured) return null;
    return Math.round((s.slaMet / s.slaMeasured) * 100);
  }, [s]);

  return (
    <AppLayout title="Support Dashboard">
      {/* Headline KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4 mb-4">
        <KPI icon={<Ticket className="h-5 w-5" />} label="Open tickets" value={s?.open ?? 0} sub={`${s?.total ?? 0} total`} />
        <KPI
          icon={<AlertTriangle className="h-5 w-5" />}
          label="Overdue (SLA)"
          value={s?.overdue ?? 0}
          sub={`${s?.escalated ?? 0} escalated`}
          tone="destructive"
        />
        <KPI
          icon={<Gauge className="h-5 w-5" />}
          label="SLA met"
          value={slaPct === null ? "—" : `${slaPct}%`}
          sub={s ? `${s.slaMet}/${s.slaMeasured} resolved` : "no closed records"}
          tone="success"
        />
        <KPI icon={<Clock className="h-5 w-5" />} label="Avg resolution" value={s?.avgResolutionHrs ?? 0} sub="hours" tone="success" />
        <KPI icon={<Star className="h-5 w-5" />} label="CSAT" value={s?.avgRating ?? 0} sub={`${s?.feedbackCount ?? 0} responses`} tone="success" />
      </div>

      {/* Volume + ageing */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
        <Card className="p-5 lg:col-span-2">
          <PanelTitle icon={<TrendingUp className="h-4 w-4" />} title="Ticket volume" hint="Last 14 days" />
          <div className="h-56">
            <ResponsiveContainer>
              <AreaChart data={s?.volume ?? []} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="createdFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="oklch(0.45 0.18 264)" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="oklch(0.45 0.18 264)" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="resolvedFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="oklch(0.62 0.15 155)" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="oklch(0.62 0.15 155)" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.92 0.008 255)" vertical={false} />
                <XAxis dataKey="day" fontSize={11} tickLine={false} axisLine={false} interval={1} />
                <YAxis fontSize={11} allowDecimals={false} tickLine={false} axisLine={false} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area type="monotone" dataKey="created" name="Created" stroke="oklch(0.45 0.18 264)" fill="url(#createdFill)" strokeWidth={2} />
                <Area type="monotone" dataKey="resolved" name="Resolved" stroke="oklch(0.62 0.15 155)" fill="url(#resolvedFill)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <PanelTitle icon={<Clock className="h-4 w-4" />} title="Ageing" hint="Open tickets" />
          <div className="h-56">
            <ResponsiveContainer>
              <BarChart data={s?.ageing ?? []} margin={{ top: 4, right: 8, left: -22, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.92 0.008 255)" vertical={false} />
                <XAxis dataKey="name" fontSize={10} tickLine={false} axisLine={false} />
                <YAxis fontSize={11} allowDecimals={false} tickLine={false} axisLine={false} />
                <Tooltip />
                <Bar dataKey="value" name="Tickets" fill="oklch(0.78 0.15 75)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Status + category + workload */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
        <Card className="p-5">
          <PanelTitle icon={<Ticket className="h-4 w-4" />} title="By status" />
          <div className="h-52">
            <ResponsiveContainer>
              <PieChart>
                <Pie data={s?.byStatus ?? []} dataKey="value" nameKey="name" innerRadius={44} outerRadius={76} paddingAngle={2}>
                  {(s?.byStatus ?? []).map((entry, i) => (
                    <Cell key={i} fill={STATUS_COLORS[entry.name] ?? "oklch(0.55 0.18 260)"} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <PanelTitle icon={<MessageSquare className="h-4 w-4" />} title="By category" />
          <div className="h-52">
            <ResponsiveContainer>
              <BarChart data={s?.byCategory ?? []} margin={{ top: 4, right: 8, left: -22, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.92 0.008 255)" vertical={false} />
                <XAxis dataKey="name" fontSize={10} tickLine={false} axisLine={false} />
                <YAxis fontSize={11} allowDecimals={false} tickLine={false} axisLine={false} />
                <Tooltip />
                <Bar dataKey="value" name="Tickets" fill="oklch(0.45 0.18 264)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <PanelTitle icon={<Users className="h-4 w-4" />} title="Workload" hint="Open per assignee" />
          <div className="h-52">
            <ResponsiveContainer>
              <BarChart data={s?.workload ?? []} layout="vertical" margin={{ top: 4, right: 12, left: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.92 0.008 255)" horizontal={false} />
                <XAxis type="number" fontSize={11} allowDecimals={false} tickLine={false} axisLine={false} />
                <YAxis type="category" dataKey="name" fontSize={10} width={72} tickLine={false} axisLine={false} />
                <Tooltip />
                <Bar dataKey="value" name="Open" fill="oklch(0.65 0.15 200)" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* CSAT + operations pulse */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
        <Card className="p-5">
          <PanelTitle icon={<Star className="h-4 w-4" />} title="Satisfaction" hint="Rating distribution" />
          <div className="h-40">
            <ResponsiveContainer>
              <BarChart data={s?.csat ?? []} margin={{ top: 4, right: 8, left: -26, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.92 0.008 255)" vertical={false} />
                <XAxis dataKey="name" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis fontSize={11} allowDecimals={false} tickLine={false} axisLine={false} />
                <Tooltip />
                <Bar dataKey="value" name="Responses" fill="oklch(0.78 0.15 75)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5 lg:col-span-2">
          <PanelTitle icon={<ListChecks className="h-4 w-4" />} title="Operations pulse" hint="Where attention is needed" />
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <PulseTile
              to="/claims"
              icon={<Receipt className="h-4 w-4" />}
              label="Claims awaiting management"
              value={pulse?.claimsAwaitingManagement ?? 0}
            />
            <PulseTile
              to="/claims"
              icon={<ShieldCheck className="h-4 w-4" />}
              label="Claims ready to pay"
              value={pulse?.claimsReadyToPay ?? 0}
            />
            <PulseTile
              to="/travel"
              icon={<Car className="h-4 w-4" />}
              label="Travel payable"
              value={`R ${Math.round(pulse?.travelPayable ?? 0).toLocaleString()}`}
            />
            <PulseTile
              to="/actions"
              icon={<ListChecks className="h-4 w-4" />}
              label="Actions overdue"
              value={pulse?.actionsOverdue ?? 0}
            />
            <PulseTile
              to="/ict"
              icon={<Cpu className="h-4 w-4" />}
              label="Warranties expiring (60d)"
              value={pulse?.warrantiesExpiring ?? 0}
            />
            <PulseTile
              to="/admin/feedback"
              icon={<Star className="h-4 w-4" />}
              label="Feedback responses"
              value={s?.feedbackCount ?? 0}
            />
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <QuickLink to="/tickets" icon={<Ticket className="h-5 w-5" />} label="Manage tickets" />
        <QuickLink to="/reports" icon={<TrendingUp className="h-5 w-5" />} label="Reports" />
        <QuickLink to="/admin/faq" icon={<BookOpen className="h-5 w-5" />} label="Knowledge base" />
        <QuickLink to="/audit" icon={<ShieldCheck className="h-5 w-5" />} label="Audit trail" />
      </div>

      {loading && <div className="text-xs text-muted-foreground mt-4">Refreshing…</div>}
    </AppLayout>
  );
}

function PanelTitle({ icon, title, hint }: { icon: React.ReactNode; title: string; hint?: string }) {
  return (
    <div className="flex items-center gap-2 mb-3">
      <span className="text-muted-foreground">{icon}</span>
      <h3 className="text-sm font-semibold">{title}</h3>
      {hint && <span className="text-[11px] text-muted-foreground">· {hint}</span>}
    </div>
  );
}

function KPI({
  icon, label, value, sub, tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: number | string;
  sub: string;
  tone?: "destructive" | "success";
}) {
  const toneClass =
    tone === "destructive" ? "text-destructive" : tone === "success" ? "text-success" : "text-primary";
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider truncate">{label}</div>
          <div className="text-2xl sm:text-3xl font-semibold mt-1 tracking-tight">{value}</div>
          <div className="text-[11px] text-muted-foreground mt-1 truncate">{sub}</div>
        </div>
        <div className={`h-9 w-9 rounded-md bg-accent flex items-center justify-center shrink-0 ${toneClass}`}>{icon}</div>
      </div>
    </Card>
  );
}

function PulseTile({
  to, icon, label, value,
}: {
  to: string;
  icon: React.ReactNode;
  label: string;
  value: number | string;
}) {
  return (
    <Link
      to={to}
      className="group rounded-lg border border-border bg-muted/30 hover:bg-accent/50 hover:border-primary/30 transition-colors p-3"
    >
      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
        {icon}
        <span className="truncate">{label}</span>
      </div>
      <div className="flex items-end justify-between mt-1">
        <span className="text-xl font-semibold tracking-tight">{value}</span>
        <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground/50 group-hover:text-primary transition-colors" />
      </div>
    </Link>
  );
}

function QuickLink({ to, icon, label }: { to: string; icon: React.ReactNode; label: string }) {
  return (
    <Link to={to} className="block">
      <Card className="p-4 hover:shadow-md transition-shadow flex items-center gap-3">
        <div className="h-9 w-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">{icon}</div>
        <span className="font-medium text-sm truncate">{label}</span>
      </Card>
    </Link>
  );
}
