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
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Plus, Loader2, Pencil, Trash2, ShieldCheck, UserCheck, Banknote, CalendarClock } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { paymentDueDate, currentCycleDue, cycleLabel, daysUntil, money } from "@/lib/claimCycle";

export const Route = createFileRoute("/_app/claims")({
  head: () => ({ meta: [{ title: "Claims & Payment Cycles — Stella Lumen Office" }] }),
  component: ClaimsPage,
});

type Row = {
  id: string; claimant: string; claim_type: string; amount: number | null;
  submitted_on: string; description: string | null; status: string;
  payment_due_date: string | null; management_approved: boolean; management_approved_at: string | null;
  admin_authorised: boolean; admin_authorised_at: string | null; paid_on: string | null;
  created_by: string | null;
};

const TYPES = ["Expense", "Travel", "Allowance", "Other"];
const today = () => new Date().toISOString().slice(0, 10);

function ClaimsPage() {
  const { user, isAdmin, isManager } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [cycle, setCycle] = useState<string>("current");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Row | null>(null);
  const [form, setForm] = useState({ claimant: "", claim_type: "Expense", amount: "", submitted_on: today(), description: "" });

  useEffect(() => { void load(); }, []);
  async function load() {
    setLoading(true);
    const { data, error } = await supabase.from("claims").select("*").order("submitted_on", { ascending: false });
    if (error) toast.error(error.message);
    setRows((data as Row[]) ?? []);
    setLoading(false);
  }

  const cycles = useMemo(() => Array.from(new Set(rows.map((r) => r.payment_due_date).filter(Boolean) as string[])).sort().reverse(), [rows]);
  const activeDue = cycle === "current" ? currentCycleDue() : cycle;
  const visible = cycle === "all" ? rows : rows.filter((r) => r.payment_due_date === activeDue);
  const sum = (f: (r: Row) => boolean) => visible.filter(f).reduce((a, r) => a + (r.amount ?? 0), 0);
  const days = cycle === "all" ? null : daysUntil(activeDue);

  function openNew() {
    setEditing(null);
    setForm({ claimant: user?.email?.split("@")[0] ?? "", claim_type: "Expense", amount: "", submitted_on: today(), description: "" });
    setOpen(true);
  }
  function openEdit(r: Row) {
    setEditing(r);
    setForm({ claimant: r.claimant, claim_type: r.claim_type, amount: String(r.amount ?? ""), submitted_on: r.submitted_on, description: r.description ?? "" });
    setOpen(true);
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const payload = { ...form, amount: Number(form.amount) || 0, description: form.description || null };
    const { error } = editing
      ? await supabase.from("claims").update(payload).eq("id", editing.id)
      : await supabase.from("claims").insert({ ...payload, status: "submitted", created_by: user?.id ?? null });
    if (error) return toast.error(error.message);
    toast.success(editing ? "Claim updated" : `Claim logged — payable ${cycleLabel(paymentDueDate(form.submitted_on))}`);
    setOpen(false); void load();
  }
  async function patch(r: Row, p: Partial<Row>, msg: string) {
    const { error } = await supabase.from("claims").update(p).eq("id", r.id);
    if (error) return toast.error(error.message);
    toast.success(msg); void load();
  }
  async function remove(r: Row) {
    if (!confirm("Delete this claim?")) return;
    const { error } = await supabase.from("claims").delete().eq("id", r.id);
    if (error) return toast.error(error.message);
    void load();
  }

  return (
    <AppLayout title="Claims">
      <div className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">Claims & Payment Cycles</h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              Claims logged by the 15th are paid on the 15th; later claims are paid at month-end. Each claim needs
              <strong> management approval</strong> and <strong>office administrator authorisation</strong> before payment.
            </p>
          </div>
          <div className="flex gap-2">
            <Select value={cycle} onValueChange={setCycle}>
              <SelectTrigger className="w-60 h-9"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="current">Current cycle ({cycleLabel(currentCycleDue())})</SelectItem>
                {cycles.filter((c) => c !== currentCycleDue()).map((c) => <SelectItem key={c} value={c}>{cycleLabel(c)}</SelectItem>)}
                <SelectItem value="all">All cycles</SelectItem>
              </SelectContent>
            </Select>
            <Button size="sm" className="gap-1.5" onClick={openNew}><Plus className="h-4 w-4" /> Log Claim</Button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Kpi icon={CalendarClock} label="Payment date" value={cycle === "all" ? "All cycles" : cycleLabel(activeDue)}
            hint={days === null ? "" : days > 0 ? `${days} day(s) to go` : days === 0 ? "Due today" : `${-days} day(s) overdue`} />
          <Kpi icon={UserCheck} label="Awaiting management" value={money(sum((r) => !r.management_approved && r.status !== "rejected"))} />
          <Kpi icon={ShieldCheck} label="Awaiting office admin" value={money(sum((r) => r.management_approved && !r.admin_authorised && r.status !== "rejected"))} />
          <Kpi icon={Banknote} label="Ready / paid" value={`${money(sum((r) => r.management_approved && r.admin_authorised && r.status !== "paid"))} / ${money(sum((r) => r.status === "paid"))}`} />
        </div>

        <Card className="overflow-hidden">
          {loading ? (
            <div className="p-12 flex justify-center"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
          ) : visible.length === 0 ? (
            <div className="p-12 text-center text-sm text-muted-foreground">No claims in this cycle.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 border-b border-border">
                  <tr>{["Claimant", "Type", "Amount", "Logged", "Payable", "Management", "Office Admin", "Status", ""].map((h) => (
                    <th key={h} className="text-left px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{h}</th>
                  ))}</tr>
                </thead>
                <tbody>
                  {visible.map((r) => {
                    const ready = r.management_approved && r.admin_authorised;
                    const locked = r.status === "paid" || r.status === "rejected";
                    return (
                      <tr key={r.id} className="border-b border-border/60 hover:bg-muted/30">
                        <td className="px-4 py-2.5 font-medium">{r.claimant}</td>
                        <td className="px-4 py-2.5">{r.claim_type}</td>
                        <td className="px-4 py-2.5 tabular-nums">{money(r.amount)}</td>
                        <td className="px-4 py-2.5">{new Date(r.submitted_on).toLocaleDateString()}</td>
                        <td className="px-4 py-2.5 text-xs">{cycleLabel(r.payment_due_date)}</td>
                        <td className="px-4 py-2.5">
                          {r.management_approved ? <Ok at={r.management_approved_at} onUndo={isManager && !locked ? () => patch(r, { management_approved: false }, "Approval withdrawn") : undefined} />
                            : isManager && !locked ? <Button size="sm" variant="outline" className="h-7" onClick={() => patch(r, { management_approved: true, status: "under_review" }, "Approved by management")}>Approve</Button>
                            : <Pending />}
                        </td>
                        <td className="px-4 py-2.5">
                          {r.admin_authorised ? <Ok at={r.admin_authorised_at} onUndo={isAdmin && !locked ? () => patch(r, { admin_authorised: false }, "Authorisation withdrawn") : undefined} />
                            : isAdmin && !locked ? <Button size="sm" variant="outline" className="h-7" onClick={() => patch(r, { admin_authorised: true }, "Authorised by office administrator")}>Authorise</Button>
                            : <Pending />}
                        </td>
                        <td className="px-4 py-2.5">
                          {r.status === "paid" ? <Badge className="bg-primary/10 text-primary border-primary/20" variant="secondary">Paid {r.paid_on && new Date(r.paid_on).toLocaleDateString()}</Badge>
                            : r.status === "rejected" ? <Badge variant="secondary" className="bg-destructive/15 text-destructive">Rejected</Badge>
                            : ready ? <Badge variant="secondary" className="bg-success/15 text-success">Ready to pay</Badge>
                            : <Badge variant="secondary">Pending sign-off</Badge>}
                        </td>
                        <td className="px-4 py-2.5 text-right whitespace-nowrap">
                          {isAdmin && ready && r.status !== "paid" && (
                            <Button size="sm" className="h-7 mr-1" onClick={() => patch(r, { status: "paid" }, "Marked as paid")}>Mark paid</Button>
                          )}
                          {isManager && !locked && (
                            <Button size="sm" variant="ghost" className="h-7 text-destructive" onClick={() => patch(r, { status: "rejected", management_approved: false, admin_authorised: false }, "Claim rejected")}>Reject</Button>
                          )}
                          {!locked && (r.created_by === user?.id || isAdmin) && (
                            <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(r)}><Pencil className="h-3.5 w-3.5" /></Button>
                          )}
                          {isAdmin && (
                            <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => remove(r)}><Trash2 className="h-3.5 w-3.5" /></Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? "Edit Claim" : "Log Claim"}</DialogTitle></DialogHeader>
          <form onSubmit={save} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Claimant *</Label><Input required value={form.claimant} onChange={(e) => setForm({ ...form, claimant: e.target.value })} /></div>
              <div className="space-y-1.5"><Label>Type *</Label>
                <Select value={form.claim_type} onValueChange={(v) => setForm({ ...form, claim_type: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5"><Label>Amount (R) *</Label><Input required type="number" step="0.01" min="0" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></div>
              <div className="space-y-1.5"><Label>Date logged *</Label><Input required type="date" value={form.submitted_on} onChange={(e) => setForm({ ...form, submitted_on: e.target.value })} /></div>
            </div>
            <p className="text-xs text-muted-foreground">Payable: <strong>{cycleLabel(paymentDueDate(form.submitted_on || today()))}</strong></p>
            <div className="space-y-1.5"><Label>Description</Label><Textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
            <DialogFooter><Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit">Save</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}

function Kpi({ icon: Icon, label, value, hint }: { icon: typeof Plus; label: string; value: string; hint?: string }) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-2 text-xs text-muted-foreground uppercase tracking-wider"><Icon className="h-4 w-4" />{label}</div>
      <div className="mt-1 font-semibold">{value}</div>
      {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
    </Card>
  );
}
function Ok({ at, onUndo }: { at: string | null; onUndo?: () => void }) {
  return (
    <button type="button" disabled={!onUndo} onClick={onUndo} title={onUndo ? "Click to withdraw" : undefined}
      className="text-xs text-success font-medium text-left">
      ✓ {at ? new Date(at).toLocaleDateString() : "Signed"}
    </button>
  );
}
function Pending() { return <span className="text-xs text-muted-foreground">Pending</span>; }
