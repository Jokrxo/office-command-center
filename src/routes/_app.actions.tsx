import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Plus, ListChecks } from "lucide-react";
import { format } from "date-fns";

export const Route = createFileRoute("/_app/actions")({ component: ActionsPage });

type ActionStatus = "not_started" | "in_progress" | "complete" | "on_hold";
type Risk = "low" | "medium" | "high" | "critical";
interface Action {
  id: string; department: string | null; area: string | null; objective: string | null;
  responsibility: string | null; activity: string; risk_rating: Risk; status: ActionStatus;
  due_date: string | null; completion_date: string | null; created_at: string;
}

const STATUSES: ActionStatus[] = ["not_started", "in_progress", "complete", "on_hold"];
const RISKS: Risk[] = ["low", "medium", "high", "critical"];

const statusBadge: Record<ActionStatus, string> = {
  not_started: "bg-muted text-muted-foreground",
  in_progress: "bg-chart-2/15 text-chart-2",
  complete: "bg-success/15 text-success",
  on_hold: "bg-warning/20 text-warning-foreground",
};

function ActionsPage() {
  const [rows, setRows] = useState<Action[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    activity: "", department: "", area: "", objective: "",
    responsibility: "", risk_rating: "medium" as Risk, due_date: "",
  });

  useEffect(() => { void load(); }, []);
  async function load() {
    const { data } = await supabase.from("actions").select("*").order("created_at", { ascending: false });
    setRows((data as Action[] | null) ?? []);
  }

  const create = async () => {
    if (!form.activity) return toast.error("Activity required");
    const { data: { user } } = await supabase.auth.getUser();
    const payload = { ...form, due_date: form.due_date || null, created_by: user?.id };
    const { error } = await supabase.from("actions").insert(payload);
    if (error) return toast.error(error.message);
    toast.success("Action created"); setOpen(false); load();
    setForm({ activity: "", department: "", area: "", objective: "", responsibility: "", risk_rating: "medium", due_date: "" });
  };

  const updateStatus = async (id: string, status: ActionStatus) => {
    const patch: Partial<Action> = { status };
    if (status === "complete") patch.completion_date = new Date().toISOString().slice(0, 10);
    const { error } = await supabase.from("actions").update(patch).eq("id", id);
    if (error) return toast.error(error.message);
    load();
  };

  return (
    <AppLayout title="Actions">
      <div className="flex justify-between items-center mb-5">
        <p className="text-sm text-muted-foreground">{rows.length} actions · {rows.filter((r) => r.status === "complete").length} complete</p>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild><Button><Plus className="h-4 w-4 mr-2" />New Action</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>New Action</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <Field label="Activity"><Textarea rows={2} value={form.activity} onChange={(e) => setForm({ ...form, activity: e.target.value })} /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Department"><Input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} /></Field>
                <Field label="Area"><Input value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} /></Field>
              </div>
              <Field label="Objective"><Input value={form.objective} onChange={(e) => setForm({ ...form, objective: e.target.value })} /></Field>
              <div className="grid grid-cols-3 gap-3">
                <Field label="Responsibility"><Input value={form.responsibility} onChange={(e) => setForm({ ...form, responsibility: e.target.value })} /></Field>
                <Field label="Risk">
                  <Select value={form.risk_rating} onValueChange={(v) => setForm({ ...form, risk_rating: v as Risk })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{RISKS.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
                  </Select>
                </Field>
                <Field label="Due"><Input type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} /></Field>
              </div>
            </div>
            <DialogFooter><Button onClick={create}>Create</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="text-left px-4 py-3">Activity</th>
              <th className="text-left px-4 py-3">Department</th>
              <th className="text-left px-4 py-3">Owner</th>
              <th className="text-left px-4 py-3">Due</th>
              <th className="text-left px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-border hover:bg-accent/40">
                <td className="px-4 py-3 max-w-md"><div className="font-medium">{r.activity}</div>{r.objective && <div className="text-xs text-muted-foreground">{r.objective}</div>}</td>
                <td className="px-4 py-3 text-muted-foreground">{r.department}</td>
                <td className="px-4 py-3 text-muted-foreground">{r.responsibility}</td>
                <td className="px-4 py-3 text-muted-foreground text-xs">{r.due_date ? format(new Date(r.due_date), "MMM d, yyyy") : "—"}</td>
                <td className="px-4 py-3">
                  <Select value={r.status} onValueChange={(v) => updateStatus(r.id, v as ActionStatus)}>
                    <SelectTrigger className={`h-7 px-2 text-xs border-0 w-40 ${statusBadge[r.status]}`}><SelectValue /></SelectTrigger>
                    <SelectContent>{STATUSES.map((s) => <SelectItem key={s} value={s}>{s.replace(/_/g, " ")}</SelectItem>)}</SelectContent>
                  </Select>
                </td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={5} className="text-center py-12 text-muted-foreground"><ListChecks className="h-8 w-8 mx-auto mb-2 opacity-40" />No actions</td></tr>}
          </tbody>
        </table>
      </Card>
    </AppLayout>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-1.5"><Label className="text-xs uppercase tracking-wider text-muted-foreground">{label}</Label>{children}</div>;
}
