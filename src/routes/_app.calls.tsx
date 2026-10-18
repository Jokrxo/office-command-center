import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Plus, PhoneCall, PhoneIncoming, PhoneOff, PhoneMissed, Radio, Mic } from "lucide-react";
import { format } from "date-fns";

export const Route = createFileRoute("/_app/calls")({ component: CallsPage });

const VOIP_LINE = "031 944 4635";
const VOIP_LINE_E164 = "+27319444635";

interface Call {
  id: string; call_datetime: string; caller_name: string; caller_number: string | null;
  message: string | null; looking_for: string | null; response_status: string; remarks: string | null;
  call_status: string | null; direction: string | null; duration_seconds: number | null;
  to_number: string | null; ended_at: string | null; call_sid: string | null;
}

const STATUSES = ["pending", "in_progress", "complete", "no_response"];

const callStatusStyle: Record<string, string> = {
  ringing: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  answered: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  missed: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
  dropped: "bg-zinc-500/15 text-zinc-700 dark:text-zinc-300 border-zinc-500/30",
};

const callStatusIcon: Record<string, React.ComponentType<{ className?: string }>> = {
  ringing: Radio, answered: PhoneIncoming, missed: PhoneMissed, dropped: PhoneOff,
};

function CallsPage() {
  const [rows, setRows] = useState<Call[]>([]);
  const [open, setOpen] = useState(false);
  const [simOpen, setSimOpen] = useState(false);
  const [form, setForm] = useState({
    caller_name: "", caller_number: "", message: "", looking_for: "",
    response_status: "pending", remarks: "",
  });
  const [sim, setSim] = useState({ caller_name: "", caller_number: "+27 82 555 0142", outcome: "answered" });

  useEffect(() => {
    load();
    const ch = supabase
      .channel("call_logs_live")
      .on("postgres_changes", { event: "*", schema: "public", table: "call_logs" }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);

  async function load() {
    const { data } = await supabase.from("call_logs").select("*").order("call_datetime", { ascending: false }).limit(200);
    setRows((data as Call[] | null) ?? []);
  }

  const create = async () => {
    if (!form.caller_name) return toast.error("Caller name required");
    const { data: { user } } = await supabase.auth.getUser();
    const { error } = await supabase.from("call_logs").insert({ ...form, logged_by: user?.id, call_status: "answered", direction: "inbound" });
    if (error) return toast.error(error.message);
    toast.success("Call logged"); setOpen(false); load();
    setForm({ caller_name: "", caller_number: "", message: "", looking_for: "", response_status: "pending", remarks: "" });
  };

  const updateStatus = async (id: string, response_status: string) => {
    const { error } = await supabase.from("call_logs").update({ response_status }).eq("id", id);
    if (error) return toast.error(error.message);
    load();
  };

  const engageAiFallback = async (row: Call) => {
    const followUpNote =
      "AI-assisted follow-up requested; staff must contact the caller. No live PersonaPlex call was started.";
    const nextRemarks = row.remarks ? `${row.remarks} | ${followUpNote}` : followUpNote;
    const { error } = await supabase
      .from("call_logs")
      .update({
        response_status: "in_progress",
        remarks: nextRemarks,
      })
      .eq("id", row.id);
    if (error) return toast.error(error.message);
    toast.success("AI-assisted follow-up marked. Staff must contact the caller.");
    load();
  };

  // Simulate an incoming VoIP call by POSTing to the public webhook with Twilio-shaped payloads.
  const simulate = async () => {
    if (!sim.caller_number) return toast.error("Caller number required");
    const callSid = `SIM-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const post = (params: Record<string, string>) =>
      fetch("/api/public/hooks/twilio-voice", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams(params).toString(),
      });

    toast.info(`Incoming call from ${sim.caller_number}…`);
    await post({ CallSid: callSid, From: sim.caller_number, To: VOIP_LINE_E164, CallStatus: "ringing", Direction: "inbound", CallerName: sim.caller_name || "Unknown" });

    // After 2s, deliver the final outcome
    setTimeout(async () => {
      const map: Record<string, string> = { answered: "completed", missed: "no-answer", dropped: "failed" };
      await post({
        CallSid: callSid,
        From: sim.caller_number,
        To: VOIP_LINE_E164,
        CallStatus: map[sim.outcome] ?? "completed",
        CallDuration: sim.outcome === "answered" ? String(60 + Math.floor(Math.random() * 180)) : "0",
      });
      toast.success(`Call ${sim.outcome}`);
    }, 2000);

    setSimOpen(false);
    setSim({ caller_name: "", caller_number: "+27 82 555 0142", outcome: "answered" });
  };

  const today = new Date().toDateString();
  const todayRows = rows.filter((r) => new Date(r.call_datetime).toDateString() === today);
  const missed = todayRows.filter((r) => r.call_status === "missed").length;
  const answered = todayRows.filter((r) => r.call_status === "answered").length;

  return (
    <AppLayout title="Call Log">
      {/* VoIP line banner */}
      <div className="mb-5 rounded-lg border border-border bg-card p-4 flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
            <PhoneCall className="h-5 w-5 text-primary" />
          </div>
          <div>
            <div className="text-xs uppercase tracking-wider text-muted-foreground">VoIP Line</div>
            <div className="font-mono text-lg font-semibold">{VOIP_LINE}</div>
          </div>
          <span className="ml-2 inline-flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" /> Live · listening
          </span>
        </div>
        <div className="flex items-center gap-6 text-sm">
          <Stat label="Today" value={todayRows.length} />
          <Stat label="Answered" value={answered} tone="emerald" />
          <Stat label="Missed" value={missed} tone="rose" />
        </div>
      </div>

      <div className="flex justify-between items-center mb-5">
        <p className="text-sm text-muted-foreground">{rows.length} calls logged</p>
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <Link to="/voice-test"><Mic className="h-4 w-4 mr-2" />Test PersonaPlex voice</Link>
          </Button>
          <Dialog open={simOpen} onOpenChange={setSimOpen}>
            <DialogTrigger asChild>
              <Button variant="outline"><Radio className="h-4 w-4 mr-2" />Simulate incoming call</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Simulate incoming VoIP call</DialogTitle>
                <DialogDescription>
                  Sends a Twilio-shaped webhook to <code className="text-xs">/api/public/hooks/twilio-voice</code> as if a real call hit {VOIP_LINE}. The call appears live in the log with a ringing → final-outcome lifecycle.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3">
                <Field label="Caller name (optional)"><Input value={sim.caller_name} onChange={(e) => setSim({ ...sim, caller_name: e.target.value })} placeholder="Jane Doe" /></Field>
                <Field label="Caller number"><Input value={sim.caller_number} onChange={(e) => setSim({ ...sim, caller_number: e.target.value })} /></Field>
                <Field label="Outcome">
                  <Select value={sim.outcome} onValueChange={(v) => setSim({ ...sim, outcome: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="answered">Answered</SelectItem>
                      <SelectItem value="missed">Missed (no answer)</SelectItem>
                      <SelectItem value="dropped">Dropped (failed)</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
              </div>
              <DialogFooter><Button onClick={simulate}>Place simulated call</Button></DialogFooter>
            </DialogContent>
          </Dialog>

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
      </div>

      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="text-left px-4 py-3">Time</th>
              <th className="text-left px-4 py-3">Call</th>
              <th className="text-left px-4 py-3">Caller</th>
              <th className="text-left px-4 py-3">Looking for / Notes</th>
              <th className="text-left px-4 py-3">Duration</th>
              <th className="text-left px-4 py-3">Follow-up</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const cs = r.call_status ?? "answered";
              const Icon = callStatusIcon[cs] ?? PhoneCall;
              return (
                <tr key={r.id} className="border-t border-border hover:bg-accent/40">
                  <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">{format(new Date(r.call_datetime), "MMM d, HH:mm:ss")}</td>
                  <td className="px-4 py-3">
                    <Badge variant="outline" className={`gap-1 font-normal ${callStatusStyle[cs] ?? ""}`}>
                      <Icon className="h-3 w-3" />
                      {cs}
                    </Badge>
                    {r.call_sid && <div className="text-[10px] text-muted-foreground mt-1 font-mono">{r.call_sid.startsWith("SIM-") ? "simulated" : "VoIP"}</div>}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium">{r.caller_name}</div>
                    <div className="text-xs text-muted-foreground font-mono">{r.caller_number}</div>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground max-w-xs truncate">{r.looking_for || r.message || "—"}</td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">{r.duration_seconds ? `${r.duration_seconds}s` : "—"}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-col gap-2">
                      {(["pending", "no_response"].includes(r.response_status) || r.call_status === "missed") && (
                        <Button variant="outline" size="sm" onClick={() => engageAiFallback(r)} className="h-7 px-2 text-[10px]">
                          Prepare AI follow-up
                        </Button>
                      )}
                      <Select value={r.response_status} onValueChange={(v) => updateStatus(r.id, v)}>
                        <SelectTrigger className="h-7 w-36 text-xs"><SelectValue /></SelectTrigger>
                        <SelectContent>{STATUSES.map((s) => <SelectItem key={s} value={s}>{s.replace(/_/g, " ")}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && <tr><td colSpan={6} className="text-center py-12 text-muted-foreground"><PhoneCall className="h-8 w-8 mx-auto mb-2 opacity-40" />No calls yet — try the "Simulate incoming call" button</td></tr>}
          </tbody>
        </table>
      </Card>
    </AppLayout>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-1.5"><Label className="text-xs uppercase tracking-wider text-muted-foreground">{label}</Label>{children}</div>;
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: "emerald" | "rose" }) {
  const toneCls = tone === "emerald" ? "text-emerald-600 dark:text-emerald-400" : tone === "rose" ? "text-rose-600 dark:text-rose-400" : "text-foreground";
  return (
    <div className="text-center">
      <div className={`text-xl font-semibold ${toneCls}`}>{value}</div>
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
    </div>
  );
}
