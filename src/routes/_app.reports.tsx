import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from "recharts";
import { format, startOfMonth, subMonths } from "date-fns";
import { LineChart, Receipt, Car, ShieldCheck, Users, Activity } from "lucide-react";

export const Route = createFileRoute("/_app/reports")({
  head: () => ({ meta: [{ title: "Reports — Stella Lumen Office" }] }),
  component: ReportsPage,
});

interface TicketRow {
  status: string;
  category: string;
  created_at: string;
  resolved_at: string | null;
  sla_due_at: string | null;
  customer_name: string;
}
interface ClaimRow {
  status: string;
  amount: number | null;
  payment_due_date: string | null;
  management_approved: boolean;
  admin_authorised: boolean;
}
interface TravelRow {
  paid: boolean;
  amount: number | null;
  payment_due_date: string | null;
  management_approved: boolean;
  admin_authorised: boolean;
}

function ReportsPage() {
  const [tickets, setTickets] = useState<TicketRow[]>([]);
  const [claims, setClaims] = useState<ClaimRow[]>([]);
  const [travel, setTravel] = useState<TravelRow[]>([]);
  const [audit, setAudit] = useState<Array<{ module: string; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void (async () => {
      const [t, c, tr, a] = await Promise.all([
        supabase.from("tickets").select("status,category,created_at,resolved_at,sla_due_at,customer_name"),
        supabase.from("claims").select("status,amount,payment_due_date,management_approved,admin_authorised"),
        supabase.from("travel_claims").select("paid,amount,payment_due_date,management_approved,admin_authorised"),
        supabase.from("audit_log").select("module,created_at").limit(2000),
      ]);
      setTickets((t.data ?? []) as TicketRow[]);
      setClaims((c.data ?? []) as ClaimRow[]);
      setTravel((tr.data ?? []) as TravelRow[]);
      setAudit((a.data ?? []) as Array<{ module: string; created_at: string }>);
      setLoading(false);
    })();
  }, []);

  const monthly = useMemo(() => {
    const rows: Array<{ month: string; created: number; resolved: number }> = [];
    for (let i = 5; i >= 0; i--) {
      const start = startOfMonth(subMonths(new Date(), i));
      const end = startOfMonth(subMonths(new Date(), i - 1));
      rows.push({
        month: format(start, "MMM yy"),
        created: tickets.filter((t) => new Date(t.created_at) >= start && new Date(t.created_at) < end).length,
        resolved: tickets.filter(
          (t) => t.resolved_at && new Date(t.resolved_at) >= start && new Date(t.resolved_at) < end,
        ).length,
      });
    }
    return rows;
  }, [tickets]);

  const byCategory = useMemo(() => {
    const map = new Map<string, { count: number; hours: number; met: number; measured: number }>();
    for (const t of tickets) {
      const entry = map.get(t.category) ?? { count: 0, hours: 0, met: 0, measured: 0 };
      entry.count += 1;
      if (t.resolved_at) {
        entry.hours += (new Date(t.resolved_at).getTime() - new Date(t.created_at).getTime()) / 3600000;
        if (t.sla_due_at) {
          entry.measured += 1;
          if (new Date(t.resolved_at) <= new Date(t.sla_due_at)) entry.met += 1;
        }
      }
      map.set(t.category, entry);
    }
    return Array.from(map.entries())
      .map(([category, v]) => ({
        category,
        count: v.count,
        avgHours: v.count ? Math.round((v.hours / Math.max(1, tickets.filter((t) => t.category === category && t.resolved_at).length)) * 10) / 10 : 0,
        slaPct: v.measured ? Math.round((v.met / v.measured) * 100) : null,
      }))
      .sort((a, b) => b.count - a.count);
  }, [tickets]);

  const topCustomers = useMemo(() => {
    const map = new Map<string, { open: number; total: number }>();
    for (const t of tickets) {
      const entry = map.get(t.customer_name) ?? { open: 0, total: 0 };
      entry.total += 1;
      if (!["resolved", "closed"].includes(t.status)) entry.open += 1;
      map.set(t.customer_name, entry);
    }
    return Array.from(map.entries())
      .map(([name, v]) => ({ name, ...v }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 8);
  }, [tickets]);

  const payable = useMemo(() => {
    const claimRows = claims.filter((c) => c.status !== "paid" && c.status !== "rejected");
    const travelRows = travel.filter((t) => !t.paid);
    return {
      claimsCount: claimRows.length,
      claimsValue: claimRows.reduce((a, c) => a + (c.amount ?? 0), 0),
      travelCount: travelRows.length,
      travelValue: travelRows.reduce((a, t) => a + (t.amount ?? 0), 0),
      awaiting: claimRows.filter((c) => !c.management_approved || !c.admin_authorised).length,
    };
  }, [claims, travel]);

  const auditByModule = useMemo(() => {
    const cutoff = Date.now() - 30 * 86400000;
    const map = new Map<string, number>();
    for (const a of audit) {
      if (new Date(a.created_at).getTime() < cutoff) continue;
      map.set(a.module, (map.get(a.module) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .map(([module, events]) => ({ module, events }))
      .sort((a, b) => b.events - a.events)
      .slice(0, 10);
  }, [audit]);

  return (
    <AppLayout title="Reports">
      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight flex items-center gap-2">
            <LineChart className="h-4 w-4 text-primary" /> Cross-module reporting
          </h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            Volume, resolution performance, account concentration and cash commitments — computed from the records
            you can already access.
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Stat icon={<Receipt className="h-4 w-4" />} label="Open claims" value={payable.claimsCount} sub={`R ${payable.claimsValue.toLocaleString()}`} />
          <Stat icon={<ShieldCheck className="h-4 w-4" />} label="Awaiting sign-off" value={payable.awaiting} sub="management or office admin" />
          <Stat icon={<Car className="h-4 w-4" />} label="Travel unpaid" value={payable.travelCount} sub={`R ${Math.round(payable.travelValue).toLocaleString()}`} />
          <Stat icon={<Users className="h-4 w-4" />} label="Customers" value={topCustomers.length ? new Set(tickets.map((t) => t.customer_name)).size : 0} sub="distinct requesters" />
        </div>

        <Card className="p-5">
          <SectionTitle icon={<LineChart className="h-4 w-4" />} title="Ticket volume by month" hint="Last 6 months" />
          <div className="h-64">
            <ResponsiveContainer>
              <BarChart data={monthly} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.92 0.008 255)" vertical={false} />
                <XAxis dataKey="month" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis fontSize={11} allowDecimals={false} tickLine={false} axisLine={false} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="created" name="Created" fill="oklch(0.45 0.18 264)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="resolved" name="Resolved" fill="oklch(0.62 0.15 155)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card className="overflow-hidden">
            <div className="p-5 pb-3">
              <SectionTitle icon={<Activity className="h-4 w-4" />} title="Resolution by category" hint="Average hours to resolve" />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 border-y border-border">
                  <tr>
                    {["Category", "Tickets", "Avg hours", "SLA met"].map((h) => (
                      <th key={h} className={`text-left px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground ${h !== "Category" ? "text-right" : ""}`}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {byCategory.map((row) => (
                    <tr key={row.category} className="border-b border-border/60">
                      <td className="px-4 py-2 capitalize">{row.category}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{row.count}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{row.avgHours}</td>
                      <td className="px-4 py-2 text-right tabular-nums">
                        {row.slaPct === null ? <span className="text-muted-foreground">—</span> : `${row.slaPct}%`}
                      </td>
                    </tr>
                  ))}
                  {byCategory.length === 0 && (
                    <tr><td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">No tickets yet</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>

          <Card className="overflow-hidden">
            <div className="p-5 pb-3">
              <SectionTitle icon={<Users className="h-4 w-4" />} title="Top requesters" hint="By ticket volume" />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 border-y border-border">
                  <tr>
                    {["Customer", "Open", "Total"].map((h) => (
                      <th key={h} className={`text-left px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground ${h !== "Customer" ? "text-right" : ""}`}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {topCustomers.map((row) => (
                    <tr key={row.name} className="border-b border-border/60">
                      <td className="px-4 py-2 truncate max-w-[220px]">{row.name}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{row.open}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{row.total}</td>
                    </tr>
                  ))}
                  {topCustomers.length === 0 && (
                    <tr><td colSpan={3} className="px-4 py-8 text-center text-muted-foreground">No customers yet</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        <Card className="p-5">
          <SectionTitle icon={<Activity className="h-4 w-4" />} title="Audit activity by module" hint="Last 30 days" />
          <div className="h-56">
            <ResponsiveContainer>
              <BarChart data={auditByModule} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.92 0.008 255)" vertical={false} />
                <XAxis dataKey="module" fontSize={10} tickLine={false} axisLine={false} interval={0} angle={-15} textAnchor="end" height={48} />
                <YAxis fontSize={11} allowDecimals={false} tickLine={false} axisLine={false} />
                <Tooltip />
                <Bar dataKey="events" name="Events" fill="oklch(0.65 0.15 200)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {loading && <div className="text-xs text-muted-foreground">Loading report data…</div>}
      </div>
    </AppLayout>
  );
}

function SectionTitle({ icon, title, hint }: { icon: React.ReactNode; title: string; hint?: string }) {
  return (
    <div className="flex items-center gap-2 mb-3">
      <span className="text-muted-foreground">{icon}</span>
      <h3 className="text-sm font-semibold">{title}</h3>
      {hint && <span className="text-[11px] text-muted-foreground">· {hint}</span>}
    </div>
  );
}

function Stat({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: number; sub: string }) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">
        {icon}<span className="truncate">{label}</span>
      </div>
      <div className="text-2xl font-semibold tracking-tight mt-1">{value}</div>
      <div className="text-[11px] text-muted-foreground truncate">{sub}</div>
    </Card>
  );
}
