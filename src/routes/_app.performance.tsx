import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from "recharts";

export const Route = createFileRoute("/_app/performance")({ component: PerformancePage });

interface Entry {
  id: string; employee_name: string; period: string; metric_name: string;
  target: number; actual: number; notes: string | null;
}

function PerformancePage() {
  const [rows, setRows] = useState<Entry[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    employee_name: "", period: new Date().toISOString().slice(0, 7),
    metric_name: "", target: 0, actual: 0, notes: "",
  });

  useEffect(() => { load(); }, []);
  async function load() {
    const { data } = await supabase.from("performance_entries").select("*").order("period", { ascending: false });
    setRows((data as Entry[] | null) ?? []);
  }

  const create = async () => {
    if (!form.employee_name || !form.metric_name) return toast.error("Employee + metric required");
    const { error } = await supabase.from("performance_entries").insert(form);
    if (error) return toast.error(error.message);
    toast.success("Entry added"); setOpen(false); load();
  };

  // Aggregated by employee
  const byEmployee: Record<string, { name: string; target: number; actual: number }> = {};
  rows.forEach((r) => {
    if (!byEmployee[r.employee_name]) byEmployee[r.employee_name] = { name: r.employee_name, target: 0, actual: 0 };
    byEmployee[r.employee_name].target += Number(r.target);
    byEmployee[r.employee_name].actual += Number(r.actual);
  });
  const chartData = Object.values(byEmployee);

  return (
    <AppLayout title="Performance Tracking">
      <div className="flex justify-between items-center mb-5">
        <p className="text-sm text-muted-foreground">{rows.length} entries</p>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild><Button><Plus className="h-4 w-4 mr-2" />Add Entry</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Performance Entry</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Employee"><Input value={form.employee_name} onChange={(e) => setForm({ ...form, employee_name: e.target.value })} /></Field>
                <Field label="Period (YYYY-MM)"><Input value={form.period} onChange={(e) => setForm({ ...form, period: e.target.value })} /></Field>
              </div>
              <Field label="Metric"><Input value={form.metric_name} onChange={(e) => setForm({ ...form, metric_name: e.target.value })} placeholder="e.g. Calls answered" /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Target"><Input type="number" value={form.target} onChange={(e) => setForm({ ...form, target: +e.target.value })} /></Field>
                <Field label="Actual"><Input type="number" value={form.actual} onChange={(e) => setForm({ ...form, actual: +e.target.value })} /></Field>
              </div>
            </div>
            <DialogFooter><Button onClick={create}>Save</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Card className="p-5 mb-6">
        <h3 className="text-sm font-semibold mb-4">Target vs Actual by Employee</h3>
        <div className="h-72">
          <ResponsiveContainer>
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.92 0.008 255)" />
              <XAxis dataKey="name" fontSize={12} />
              <YAxis fontSize={12} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="target" fill="oklch(0.65 0.15 200)" radius={[4, 4, 0, 0]} />
              <Bar dataKey="actual" fill="oklch(0.36 0.16 264)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="text-left px-4 py-3">Employee</th>
              <th className="text-left px-4 py-3">Period</th>
              <th className="text-left px-4 py-3">Metric</th>
              <th className="text-right px-4 py-3">Target</th>
              <th className="text-right px-4 py-3">Actual</th>
              <th className="text-right px-4 py-3">Achievement</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const pct = r.target > 0 ? Math.round((r.actual / r.target) * 100) : 0;
              return (
                <tr key={r.id} className="border-t border-border">
                  <td className="px-4 py-3 font-medium">{r.employee_name}</td>
                  <td className="px-4 py-3 text-muted-foreground">{r.period}</td>
                  <td className="px-4 py-3">{r.metric_name}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{r.target}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{r.actual}</td>
                  <td className="px-4 py-3 text-right">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${pct >= 100 ? "bg-success/15 text-success" : pct >= 75 ? "bg-warning/20 text-warning-foreground" : "bg-destructive/15 text-destructive"}`}>{pct}%</span>
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && <tr><td colSpan={6} className="text-center py-12 text-muted-foreground">No entries</td></tr>}
          </tbody>
        </table>
      </Card>
    </AppLayout>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-1.5"><Label className="text-xs uppercase tracking-wider text-muted-foreground">{label}</Label>{children}</div>;
}
