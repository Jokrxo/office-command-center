import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter,
} from "@/components/ui/dialog";
import { Plus, Search, Loader2, Trash2, Pencil, MapPin } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { lookupDistance } from "@/lib/maps.functions";
import { cycleLabel, paymentDueDate } from "@/lib/claimCycle";

export const Route = createFileRoute("/_app/travel")({ component: TravelClaimsPage });

const RATE_PER_KM = 3.5;

type Row = {
  id: string;
  claim_date: string;
  staff_member: string;
  description: string | null;
  origin: string;
  destination: string;
  distance_km: number | null;
  rate_per_km: number;
  amount: number | null;
  authorised: boolean;
  paid: boolean;
  notes: string | null;
  created_by: string | null;
  payment_due_date: string | null;
  management_approved: boolean;
  admin_authorised: boolean;
};

const EMPTY: Partial<Row> = {
  claim_date: new Date().toISOString().slice(0, 10),
  staff_member: "",
  description: "",
  origin: "",
  destination: "",
  distance_km: 0,
  rate_per_km: RATE_PER_KM,
  authorised: false,
  paid: false,
  notes: "",
};

function TravelClaimsPage() {
  const { user, isAdmin, isManager } = useAuth();
  const lookup = useServerFn(lookupDistance);
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Row | null>(null);
  const [form, setForm] = useState<Partial<Row>>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [lookingUp, setLookingUp] = useState(false);

  useEffect(() => { void load(); }, []);

  async function load() {
    setLoading(true);
    const { data, error } = await supabase
      .from("travel_claims")
      .select("*")
      .order("claim_date", { ascending: false });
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
    setForm({ ...row });
    setOpen(true);
  }

  async function fetchDistance() {
    if (!form.origin || !form.destination) {
      toast.error("Enter both origin and destination first");
      return;
    }
    setLookingUp(true);
    try {
      const res = await lookup({ data: { origin: form.origin, destination: form.destination } });
      setForm((f) => ({ ...f, distance_km: res.distance_km }));
      toast.success(`Distance: ${res.distance_km} km — R ${(res.distance_km * RATE_PER_KM).toFixed(2)}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Lookup failed");
    } finally {
      setLookingUp(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const payload = {
      claim_date: form.claim_date || new Date().toISOString().slice(0, 10),
      staff_member: form.staff_member ?? "",
      description: form.description || null,
      origin: form.origin ?? "",
      destination: form.destination ?? "",
      distance_km: Number(form.distance_km ?? 0),
      rate_per_km: Number(form.rate_per_km ?? RATE_PER_KM),
      management_approved: !!form.management_approved,
      admin_authorised: !!form.admin_authorised,
      paid: !!form.paid,
      notes: form.notes || null,
      ...(editing ? {} : { created_by: user?.id ?? null }),
    };
    const q = editing
      ? supabase.from("travel_claims").update(payload).eq("id", editing.id)
      : supabase.from("travel_claims").insert(payload);
    const { error } = await q;
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success(editing ? "Updated" : "Created");
    setOpen(false);
    void load();
  }

  async function remove(row: Row) {
    if (!confirm("Delete this travel claim?")) return;
    const { error } = await supabase.from("travel_claims").delete().eq("id", row.id);
    if (error) { toast.error(error.message); return; }
    toast.success("Deleted");
    void load();
  }

  const filtered = rows.filter((r) => {
    if (!search) return true;
    const s = search.toLowerCase();
    return [r.staff_member, r.origin, r.destination, r.description]
      .some((v) => String(v ?? "").toLowerCase().includes(s));
  });

  const totals = filtered.reduce(
    (acc, r) => ({ km: acc.km + (r.distance_km ?? 0), amount: acc.amount + (r.amount ?? 0) }),
    { km: 0, amount: 0 },
  );

  return (
    <AppLayout title="Travel Claims">
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">Travel Claims</h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              Log trips with Google Maps distance lookup. Reimbursed at <strong>R {RATE_PER_KM.toFixed(2)}/km</strong>.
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
                  <Plus className="h-4 w-4" /> New Claim
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>{editing ? "Edit Travel Claim" : "New Travel Claim"}</DialogTitle>
                </DialogHeader>
                <form onSubmit={submit} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="claim_date">Date *</Label>
                      <Input id="claim_date" type="date" required
                        value={form.claim_date ?? ""}
                        onChange={(e) => setForm({ ...form, claim_date: e.target.value })} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="staff_member">Staff Member *</Label>
                      <Input id="staff_member" required
                        value={form.staff_member ?? ""}
                        onChange={(e) => setForm({ ...form, staff_member: e.target.value })} />
                    </div>
                    <div className="space-y-1.5 md:col-span-2">
                      <Label htmlFor="description">Description</Label>
                      <Input id="description"
                        placeholder="e.g. Transportation and Commuting"
                        value={form.description ?? ""}
                        onChange={(e) => setForm({ ...form, description: e.target.value })} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="origin">Origin *</Label>
                      <Input id="origin" required placeholder="e.g. Stella Lumen HQ, Durban"
                        value={form.origin ?? ""}
                        onChange={(e) => setForm({ ...form, origin: e.target.value })} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="destination">Destination *</Label>
                      <Input id="destination" required placeholder="e.g. 79 Springside Road, Hillcrest"
                        value={form.destination ?? ""}
                        onChange={(e) => setForm({ ...form, destination: e.target.value })} />
                    </div>
                    <div className="md:col-span-2">
                      <Button type="button" variant="outline" size="sm" onClick={fetchDistance} disabled={lookingUp} className="gap-1.5">
                        {lookingUp ? <Loader2 className="h-4 w-4 animate-spin" /> : <MapPin className="h-4 w-4" />}
                        Lookup distance with Google Maps
                      </Button>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="distance_km">Distance (km)</Label>
                      <Input id="distance_km" type="number" step="0.01" min="0"
                        value={String(form.distance_km ?? 0)}
                        onChange={(e) => setForm({ ...form, distance_km: Number(e.target.value) })} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Amount (auto)</Label>
                      <div className="h-10 px-3 rounded-md border bg-muted/40 flex items-center text-sm font-medium">
                        R {((Number(form.distance_km) || 0) * RATE_PER_KM).toFixed(2)}
                      </div>
                    </div>
                    <div className="space-y-1.5 md:col-span-2">
                      <Label htmlFor="notes">Notes</Label>
                      <Textarea id="notes" rows={2}
                        value={form.notes ?? ""}
                        onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                    </div>
                    <p className="md:col-span-2 text-xs text-muted-foreground">
                      Payable: <strong>{cycleLabel(paymentDueDate(form.claim_date || new Date().toISOString().slice(0, 10)))}</strong> — requires management and office administrator sign-off.
                    </p>
                    <label className="flex items-center gap-2 text-sm">
                      <Checkbox checked={!!form.management_approved} disabled={!isManager}
                        onCheckedChange={(v) => setForm({ ...form, management_approved: !!v })} />
                      Management approved
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                      <Checkbox checked={!!form.admin_authorised} disabled={!isAdmin}
                        onCheckedChange={(v) => setForm({ ...form, admin_authorised: !!v })} />
                      Office admin authorised
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                      <Checkbox checked={!!form.paid} disabled={!isAdmin || !(form.management_approved && form.admin_authorised)}
                        onCheckedChange={(v) => setForm({ ...form, paid: !!v })} />
                      Paid
                    </label>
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
              No travel claims yet — click "New Claim" to add the first trip.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 border-b border-border">
                  <tr>
                    {["Date","Staff","Description","Origin","Destination","Distance","Amount","Payable","Auth","Paid",""].map((h) => (
                      <th key={h} className="text-left px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((r) => (
                    <tr key={r.id} className="border-b border-border/60 hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-2.5">{new Date(r.claim_date).toLocaleDateString()}</td>
                      <td className="px-4 py-2.5">{r.staff_member}</td>
                      <td className="px-4 py-2.5 text-muted-foreground">{r.description || "—"}</td>
                      <td className="px-4 py-2.5">{r.origin}</td>
                      <td className="px-4 py-2.5">{r.destination}</td>
                      <td className="px-4 py-2.5 tabular-nums">{(r.distance_km ?? 0).toFixed(2)} km</td>
                      <td className="px-4 py-2.5 tabular-nums font-medium">R {(r.amount ?? 0).toFixed(2)}</td>
                      <td className="px-4 py-2.5 text-xs whitespace-nowrap">{cycleLabel(r.payment_due_date)}</td>
                      <td className="px-4 py-2.5">
                        <Badge variant="secondary" className={r.authorised ? "bg-success/15 text-success border-success/30" : "bg-muted text-muted-foreground"}>
                          {r.authorised ? "Both" : r.management_approved ? "Mgmt only" : r.admin_authorised ? "Admin only" : "No"}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge variant="secondary" className={r.paid ? "bg-primary/10 text-primary border-primary/20" : "bg-muted text-muted-foreground"}>
                          {r.paid ? "Yes" : "No"}
                        </Badge>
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
                  ))}
                </tbody>
                <tfoot className="bg-muted/30 border-t border-border">
                  <tr>
                    <td colSpan={5} className="px-4 py-2.5 text-right font-semibold uppercase text-[11px] tracking-wider text-muted-foreground">Totals</td>
                    <td className="px-4 py-2.5 tabular-nums font-semibold">{totals.km.toFixed(2)} km</td>
                    <td className="px-4 py-2.5 tabular-nums font-semibold">R {totals.amount.toFixed(2)}</td>
                    <td colSpan={4} />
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
