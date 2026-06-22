import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Plus, Search, Loader2, Trash2, Pencil, Play, Square } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/_app/timesheets")({ component: TimesheetsPage });

type Row = {
  id: string;
  entry_date: string;
  staff_member: string;
  client_product: string | null;
  area_project: string | null;
  objective: string | null;
  activity: string;
  clock_in: string | null;
  clock_out: string | null;
  total_hours: number | null;
  status: string;
  comments: string | null;
  created_by: string | null;
};

const STATUSES = [
  { value: "in_progress", label: "In progress", tone: "bg-chart-2/15 text-chart-2 border-chart-2/30" },
  { value: "completed", label: "Completed", tone: "bg-success/15 text-success border-success/30" },
  { value: "blocked", label: "Blocked", tone: "bg-warning/15 text-warning-foreground border-warning/30" },
  { value: "cancelled", label: "Cancelled", tone: "bg-muted text-muted-foreground" },
];

function toLocalDt(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const EMPTY: Partial<Row> = {
  entry_date: new Date().toISOString().slice(0, 10),
  staff_member: "",
  client_product: "",
  area_project: "",
  objective: "",
  activity: "",
  clock_in: "",
  clock_out: "",
  status: "in_progress",
  comments: "",
};

function TimesheetsPage() {
  const { user, isAdmin } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Row | null>(null);
  const [form, setForm] = useState<Partial<Row>>(EMPTY);
  const [busy, setBusy] = useState(false);

  useEffect(() => { void load(); }, []);

  async function load() {
    setLoading(true);
    const { data, error } = await supabase
      .from("timesheets")
      .select("*")
      .order("entry_date", { ascending: false })
      .order("clock_in", { ascending: false });
    if (error) toast.error(error.message);
    setRows((data as Row[]) ?? []);
    setLoading(false);
  }

  function openCreate() {
    setEditing(null);
    setForm({ ...EMPTY, staff_member: user?.email?.split("@")[0] ?? "" });
    setOpen(true);
  }

  function openEdit(row: Row) {
    setEditing(row);
    setForm({
      ...row,
      clock_in: toLocalDt(row.clock_in),
      clock_out: toLocalDt(row.clock_out),
    });
    setOpen(true);
  }

  function clockInNow() {
    setForm((f) => ({ ...f, clock_in: toLocalDt(new Date().toISOString()) }));
  }
  function clockOutNow() {
    setForm((f) => ({
      ...f,
      clock_out: toLocalDt(new Date().toISOString()),
      status: f.status === "in_progress" ? "completed" : f.status,
    }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const payload = {
      entry_date: form.entry_date || new Date().toISOString().slice(0, 10),
      staff_member: form.staff_member ?? "",
      client_product: form.client_product || null,
      area_project: form.area_project || null,
      objective: form.objective || null,
      activity: form.activity ?? "",
      clock_in: form.clock_in ? new Date(form.clock_in).toISOString() : null,
      clock_out: form.clock_out ? new Date(form.clock_out).toISOString() : null,
      status: form.status || "in_progress",
      comments: form.comments || null,
      ...(editing ? {} : { created_by: user?.id ?? null }),
    };
    const q = editing
      ? supabase.from("timesheets").update(payload).eq("id", editing.id)
      : supabase.from("timesheets").insert(payload);
    const { error } = await q;
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success(editing ? "Updated" : "Created");
    setOpen(false);
    void load();
  }

  async function remove(row: Row) {
    if (!confirm("Delete this timesheet entry?")) return;
    const { error } = await supabase.from("timesheets").delete().eq("id", row.id);
    if (error) { toast.error(error.message); return; }
    toast.success("Deleted");
    void load();
  }

  const filtered = rows.filter((r) => {
    if (!search) return true;
    const s = search.toLowerCase();
    return [r.staff_member, r.client_product, r.area_project, r.objective, r.activity]
      .some((v) => String(v ?? "").toLowerCase().includes(s));
  });

  const totalHours = useMemo(
    () => filtered.reduce((acc, r) => acc + (r.total_hours ?? 0), 0),
    [filtered],
  );

  const liveHours = useMemo(() => {
    if (!form.clock_in || !form.clock_out) return 0;
    const ms = new Date(form.clock_out).getTime() - new Date(form.clock_in).getTime();
    return ms > 0 ? Math.round((ms / 3600000) * 100) / 100 : 0;
  }, [form.clock_in, form.clock_out]);

  return (
    <AppLayout title="Timesheets">
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">Staff Timesheets</h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              Log activities with clock-in / clock-out. Total hours are calculated automatically.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="h-4 w-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search…" className="pl-8 h-9 w-56" />
            </div>
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button onClick={openCreate} size="sm" className="gap-1.5">
                  <Plus className="h-4 w-4" /> New Entry
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>{editing ? "Edit Timesheet Entry" : "New Timesheet Entry"}</DialogTitle>
                </DialogHeader>
                <form onSubmit={submit} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="entry_date">Date *</Label>
                      <Input id="entry_date" type="date" required
                        value={form.entry_date ?? ""}
                        onChange={(e) => setForm({ ...form, entry_date: e.target.value })} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="staff_member">Staff Member *</Label>
                      <Input id="staff_member" required
                        value={form.staff_member ?? ""}
                        onChange={(e) => setForm({ ...form, staff_member: e.target.value })} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="client_product">Client / Product</Label>
                      <Input id="client_product"
                        value={form.client_product ?? ""}
                        onChange={(e) => setForm({ ...form, client_product: e.target.value })} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="area_project">Area / Project</Label>
                      <Input id="area_project"
                        value={form.area_project ?? ""}
                        onChange={(e) => setForm({ ...form, area_project: e.target.value })} />
                    </div>
                    <div className="space-y-1.5 md:col-span-2">
                      <Label htmlFor="objective">Objective</Label>
                      <Input id="objective"
                        value={form.objective ?? ""}
                        onChange={(e) => setForm({ ...form, objective: e.target.value })} />
                    </div>
                    <div className="space-y-1.5 md:col-span-2">
                      <Label htmlFor="activity">Activity *</Label>
                      <Textarea id="activity" required rows={2}
                        value={form.activity ?? ""}
                        onChange={(e) => setForm({ ...form, activity: e.target.value })} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="clock_in">Clock In</Label>
                      <div className="flex gap-2">
                        <Input id="clock_in" type="datetime-local"
                          value={form.clock_in ?? ""}
                          onChange={(e) => setForm({ ...form, clock_in: e.target.value })} />
                        <Button type="button" variant="outline" size="icon" title="Clock in now" onClick={clockInNow}>
                          <Play className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="clock_out">Clock Out</Label>
                      <div className="flex gap-2">
                        <Input id="clock_out" type="datetime-local"
                          value={form.clock_out ?? ""}
                          onChange={(e) => setForm({ ...form, clock_out: e.target.value })} />
                        <Button type="button" variant="outline" size="icon" title="Clock out now" onClick={clockOutNow}>
                          <Square className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Total Hours (auto)</Label>
                      <div className="h-10 px-3 rounded-md border bg-muted/40 flex items-center text-sm font-medium">
                        {liveHours.toFixed(2)} h
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="status">Status</Label>
                      <Select value={form.status ?? "in_progress"} onValueChange={(v) => setForm({ ...form, status: v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {STATUSES.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5 md:col-span-2">
                      <Label htmlFor="comments">Comments</Label>
                      <Textarea id="comments" rows={2}
                        value={form.comments ?? ""}
                        onChange={(e) => setForm({ ...form, comments: e.target.value })} />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
                    <Button type="submit" disabled={busy}>{busy ? "Saving…" : editing ? "Save changes" : "Create"}</Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        <Card className="overflow-hidden">
          {loading ? (
            <div className="p-12 flex items-center justify-center text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-12 text-center text-sm text-muted-foreground">
              No timesheet entries yet — click "New Entry" to log your first activity.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 border-b border-border">
                  <tr>
                    {["Date","Staff","Client / Product","Area / Project","Activity","Clock In","Clock Out","Hours","Status",""].map((h) => (
                      <th key={h} className="text-left px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((r) => {
                    const st = STATUSES.find((s) => s.value === r.status);
                    return (
                      <tr key={r.id} className="border-b border-border/60 hover:bg-muted/30 transition-colors">
                        <td className="px-4 py-2.5">{new Date(r.entry_date).toLocaleDateString()}</td>
                        <td className="px-4 py-2.5">{r.staff_member}</td>
                        <td className="px-4 py-2.5 text-muted-foreground">{r.client_product || "—"}</td>
                        <td className="px-4 py-2.5 text-muted-foreground">{r.area_project || "—"}</td>
                        <td className="px-4 py-2.5 max-w-xs truncate" title={r.activity}>{r.activity}</td>
                        <td className="px-4 py-2.5 tabular-nums text-xs">{r.clock_in ? new Date(r.clock_in).toLocaleString() : "—"}</td>
                        <td className="px-4 py-2.5 tabular-nums text-xs">{r.clock_out ? new Date(r.clock_out).toLocaleString() : "—"}</td>
                        <td className="px-4 py-2.5 tabular-nums font-medium">{(r.total_hours ?? 0).toFixed(2)}</td>
                        <td className="px-4 py-2.5">
                          <Badge variant="secondary" className={st?.tone ?? ""}>{st?.label ?? r.status}</Badge>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <div className="inline-flex gap-1">
                            <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(r)}>
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            {(isAdmin || r.created_by === user?.id) && (
                              <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => remove(r)}>
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="bg-muted/30 border-t border-border">
                  <tr>
                    <td colSpan={7} className="px-4 py-2.5 text-right font-semibold uppercase text-[11px] tracking-wider text-muted-foreground">Total Hours</td>
                    <td className="px-4 py-2.5 tabular-nums font-semibold">{totalHours.toFixed(2)}</td>
                    <td colSpan={2} />
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </Card>
      </div>
    </AppLayout>
  );
}
