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
import { Plus, PhoneCall } from "lucide-react";
import { format } from "date-fns";

export const Route = createFileRoute("/_app/calls")({ component: CallsPage });

interface Call {
  id: string; call_datetime: string; caller_name: string; caller_number: string | null;
  message: string | null; looking_for: string | null; response_status: string; remarks: string | null;
}

const STATUSES = ["pending", "in_progress", "complete", "no_response"];

function CallsPage() {
  const [rows, setRows] = useState<Call[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    caller_name: "", caller_number: "", message: "", looking_for: "",
    response_status: "pending", remarks: "",
  });

  useEffect(() => { load(); }, []);
  async function load() {
    const { data } = await supabase.from("call_logs").select("*").order("call_datetime", { ascending: false });
    setRows((data as Call[] | null) ?? []);
  }

  const create = async () => {
    if (!form.caller_name) return toast.error("Caller name required");
    const { data: { user } } = await supabase.auth.getUser();
    const { error } = await supabase.from("call_logs").insert({ ...form, logged_by: user?.id });
    if (error) return toast.error(error.message);
    toast.success("Call logged"); setOpen(false); load();
    setForm({ caller_name: "", caller_number: "", message: "", looking_for: "", response_status: "pending", remarks: "" });
  };

  const updateStatus = async (id: string, response_status: string) => {
    const { error } = await supabase.from("call_logs").update({ response_status }).eq("id", id);
    if (error) return toast.error(error.message);
    load();
  };

  return (
    <AppLayout title="Call Log">
      <div className="flex justify-between items-center mb-5">
        <p className="text-sm text-muted-foreground">{rows.length} calls logged</p>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild><Button><Plus className="h-4 w-4 mr-2" />Log Call</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Log a Call</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Caller name"><Input value={form.caller_name} onChange={(e) => setForm({ ...form, caller_name: e.target.value })} /></Field>
                <Field label="Phone number"><Input value={form.caller_number} onChange={(e) => setForm({ ...form, caller_number: e.target.value })} /></Field>
              </div>
              <Field label="Looking for"><Input value={form.looking_for} onChange={(e) => setForm({ ...form, looking_for: e.target.value })} /></Field>
              <Field label="Message"><Textarea rows={3} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} /></Field>
              <Field label="Remarks"><Input value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} /></Field>
            </div>
            <DialogFooter><Button onClick={create}>Save</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="text-left px-4 py-3">Date</th>
              <th className="text-left px-4 py-3">Caller</th>
              <th className="text-left px-4 py-3">Looking for</th>
              <th className="text-left px-4 py-3">Message</th>
              <th className="text-left px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-border hover:bg-accent/40">
                <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">{format(new Date(r.call_datetime), "MMM d, HH:mm")}</td>
                <td className="px-4 py-3"><div className="font-medium">{r.caller_name}</div><div className="text-xs text-muted-foreground">{r.caller_number}</div></td>
                <td className="px-4 py-3 text-muted-foreground">{r.looking_for}</td>
                <td className="px-4 py-3 text-muted-foreground max-w-xs truncate">{r.message}</td>
                <td className="px-4 py-3">
                  <Select value={r.response_status} onValueChange={(v) => updateStatus(r.id, v)}>
                    <SelectTrigger className="h-7 w-36 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>{STATUSES.map((s) => <SelectItem key={s} value={s}>{s.replace(/_/g, " ")}</SelectItem>)}</SelectContent>
                  </Select>
                </td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={5} className="text-center py-12 text-muted-foreground"><PhoneCall className="h-8 w-8 mx-auto mb-2 opacity-40" />No calls</td></tr>}
          </tbody>
        </table>
      </Card>
    </AppLayout>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-1.5"><Label className="text-xs uppercase tracking-wider text-muted-foreground">{label}</Label>{children}</div>;
}
