/* Admin Tickets — list + drill-down with comments, AI suggest, status workflow, resolve */
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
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
import { toast } from "sonner";
import { Ticket as TicketIcon, Flag, Send, Sparkles, CheckCircle2, AlertTriangle, Clock, Lock } from "lucide-react";
import { format, formatDistanceToNow, differenceInHours } from "date-fns";

export const Route = createFileRoute("/_app/tickets")({ component: TicketsPage });

type Status = "new" | "in_progress" | "pending" | "resolved" | "closed";
type Priority = "low" | "medium" | "high" | "critical";
type Category = "general" | "product" | "service" | "billing" | "technical";

interface Ticket {
  id: string; ticket_number: number;
  customer_name: string; customer_email: string; customer_phone: string | null;
  subject: string; description: string;
  category: Category; priority: Priority; status: Status;
  assigned_to: string | null; assigned_to_email: string | null;
  status_changed_at: string; sla_due_at: string | null;
  escalated: boolean; escalated_at: string | null;
  resolved_at: string | null; resolution_summary: string | null;
  access_token: string; created_at: string; updated_at: string;
}

interface Comment {
  id: string; ticket_id: string; author_id: string | null; author_name: string | null;
  body: string; is_internal: boolean; is_customer: boolean; is_ai_suggested: boolean;
  created_at: string;
}

const STATUSES: Status[] = ["new", "in_progress", "pending", "resolved", "closed"];
const PRIORITIES: Priority[] = ["low", "medium", "high", "critical"];

const statusBadge: Record<Status, string> = {
  new: "bg-primary/15 text-primary",
  in_progress: "bg-chart-2/15 text-chart-2",
  pending: "bg-warning/20 text-warning-foreground",
  resolved: "bg-success/15 text-success",
  closed: "bg-muted text-muted-foreground",
};
const priorityBadge: Record<Priority, string> = {
  low: "bg-muted text-muted-foreground",
  medium: "bg-chart-2/15 text-chart-2",
  high: "bg-warning/20 text-warning-foreground",
  critical: "bg-destructive/15 text-destructive",
};

function TicketsPage() {
  const [rows, setRows] = useState<Ticket[]>([]);
  const [filter, setFilter] = useState<Status | "all" | "overdue">("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Ticket | null>(null);

  useEffect(() => { void load(); }, []);
  async function load() {
    const { data } = await supabase.from("tickets").select("*").order("created_at", { ascending: false });
    setRows((data as Ticket[] | null) ?? []);
  }

  const filtered = useMemo(() => {
    let out = rows;
    if (filter === "overdue") {
      const now = Date.now();
      out = out.filter((r) => r.sla_due_at && new Date(r.sla_due_at).getTime() < now && !["resolved","closed"].includes(r.status));
    } else if (filter !== "all") {
      out = out.filter((r) => r.status === filter);
    }
    if (search) {
      const q = search.toLowerCase();
      out = out.filter((r) => r.subject.toLowerCase().includes(q) || r.customer_name.toLowerCase().includes(q) ||
        r.customer_email.toLowerCase().includes(q) || `t-${String(r.ticket_number).padStart(4,"0")}`.includes(q));
    }
    return out;
  }, [rows, filter, search]);

  const counts = useMemo(() => {
    const now = Date.now();
    return {
      all: rows.length,
      overdue: rows.filter((r) => r.sla_due_at && new Date(r.sla_due_at).getTime() < now && !["resolved","closed"].includes(r.status)).length,
      ...Object.fromEntries(STATUSES.map((s) => [s, rows.filter((r) => r.status === s).length])),
    } as Record<string, number>;
  }, [rows]);

  return (
    <AppLayout title="Tickets">
      <div className="flex items-center justify-between mb-5 gap-3 flex-wrap">
        <div className="flex gap-2 flex-wrap">
          <Chip active={filter === "all"} onClick={() => setFilter("all")}>All ({counts.all})</Chip>
          <Chip active={filter === "overdue"} onClick={() => setFilter("overdue")} tone="destructive">
            Overdue ({counts.overdue})
          </Chip>
          {STATUSES.map((s) => (
            <Chip key={s} active={filter === s} onClick={() => setFilter(s)}>
              {s.replace(/_/g, " ")} ({counts[s] ?? 0})
            </Chip>
          ))}
        </div>
        <Input className="w-60" placeholder="Search by ID, name, email, subject…" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="text-left px-4 py-3">ID</th>
                <th className="text-left px-4 py-3">Customer</th>
                <th className="text-left px-4 py-3">Subject</th>
                <th className="text-left px-4 py-3">Category</th>
                <th className="text-left px-4 py-3">Priority</th>
                <th className="text-left px-4 py-3">Status</th>
                <th className="text-left px-4 py-3">SLA</th>
                <th className="text-left px-4 py-3">Created</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((t) => {
                const overdue = t.sla_due_at && new Date(t.sla_due_at) < new Date() && !["resolved","closed"].includes(t.status);
                return (
                  <tr key={t.id} className="border-t border-border hover:bg-accent/40 cursor-pointer" onClick={() => setSelected(t)}>
                    <td className="px-4 py-3 font-mono text-xs text-muted-foreground">T-{String(t.ticket_number).padStart(4, "0")}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium flex items-center gap-1.5">
                        {t.escalated && <Flag className="h-3.5 w-3.5 text-destructive" />}
                        {t.customer_name}
                      </div>
                      <div className="text-xs text-muted-foreground">{t.customer_email}</div>
                    </td>
                    <td className="px-4 py-3 max-w-xs truncate">{t.subject}</td>
                    <td className="px-4 py-3 text-muted-foreground capitalize">{t.category}</td>
                    <td className="px-4 py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${priorityBadge[t.priority]}`}>{t.priority}</span></td>
                    <td className="px-4 py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusBadge[t.status]}`}>{t.status.replace(/_/g, " ")}</span></td>
                    <td className="px-4 py-3 text-xs">
                      {t.sla_due_at ? (
                        <span className={overdue ? "text-destructive font-medium" : "text-muted-foreground"}>
                          {overdue ? "Overdue " : ""}{formatDistanceToNow(new Date(t.sla_due_at), { addSuffix: true })}
                        </span>
                      ) : <span className="text-muted-foreground">—</span>}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground text-xs">{format(new Date(t.created_at), "MMM d, HH:mm")}</td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr><td colSpan={8} className="text-center py-12 text-muted-foreground">
                  <TicketIcon className="h-8 w-8 mx-auto mb-2 opacity-40" />No tickets
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {selected && <TicketDetail ticket={selected} onClose={() => { setSelected(null); void load(); }} />}
    </AppLayout>
  );
}

function Chip({ active, onClick, children, tone }: { active: boolean; onClick: () => void; children: React.ReactNode; tone?: "destructive" }) {
  const cls = active
    ? tone === "destructive" ? "bg-destructive text-destructive-foreground border-destructive"
      : "bg-primary text-primary-foreground border-primary"
    : tone === "destructive" ? "bg-destructive/10 border-destructive/30 text-destructive hover:bg-destructive/20"
      : "bg-card border-border text-muted-foreground hover:bg-accent";
  return <button onClick={onClick} className={`px-3 py-1.5 rounded-md text-xs font-medium border capitalize ${cls}`}>{children}</button>;
}

function TicketDetail({ ticket, onClose }: { ticket: Ticket; onClose: () => void }) {
  const [t, setT] = useState(ticket);
  const [comments, setComments] = useState<Comment[]>([]);
  const [body, setBody] = useState("");
  const [isInternal, setIsInternal] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [resolveOpen, setResolveOpen] = useState(false);

  useEffect(() => {
    void supabase.from("ticket_comments").select("*").eq("ticket_id", t.id).order("created_at")
      .then(({ data }) => setComments((data as Comment[] | null) ?? []));
  }, [t.id]);

  const update = async (patch: Partial<Ticket>) => {
    const { data, error } = await supabase.from("tickets").update(patch).eq("id", t.id).select().single();
    if (error) { toast.error(error.message); return; }
    setT(data as Ticket);
    toast.success("Updated");
  };

  const addComment = async () => {
    if (!body.trim()) return;
    const { data: { user } } = await supabase.auth.getUser();
    const { data, error } = await supabase.from("ticket_comments").insert({
      ticket_id: t.id, body, author_id: user?.id, author_name: user?.email ?? "Support",
      author_email: user?.email, is_internal: isInternal,
    }).select().single();
    if (error) { toast.error(error.message); return; }
    setComments([...comments, data as Comment]);
    setBody("");
  };

  const aiSuggest = async () => {
    setAiBusy(true);
    try {
      const { data: faqData } = await supabase.from("faq").select("question,answer").eq("published", true).limit(10);
      const { data, error } = await supabase.functions.invoke("ai-assistant", {
        body: { mode: "suggest_reply", ticket: t, context: faqData ?? [] },
      });
      if (error) throw error;
      setBody((data as { reply?: string }).reply ?? "");
      toast.success("AI draft inserted");
    } catch (e) {
      toast.error((e as Error).message || "AI failed");
    } finally { setAiBusy(false); }
  };

  const promoteToFaq = async (c: Comment) => {
    const question = t.subject;
    const answer = c.body;
    const { error } = await supabase.from("faq").insert({
      question, answer, category: t.category, source_ticket_id: t.id,
      published: false, ai_generated: c.is_ai_suggested,
    });
    if (error) { toast.error(error.message); return; }
    toast.success("Saved to Knowledge Base (unpublished)");
  };

  const overdue = t.sla_due_at && new Date(t.sla_due_at) < new Date() && !["resolved","closed"].includes(t.status);
  const slaHrsLeft = t.sla_due_at ? differenceInHours(new Date(t.sla_due_at), new Date()) : null;

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 flex-wrap">
            <span className="font-mono text-sm text-muted-foreground">T-{String(t.ticket_number).padStart(4, "0")}</span>
            {t.subject}
            {t.escalated && <Badge variant="destructive">Escalated</Badge>}
            {overdue && <Badge variant="destructive"><AlertTriangle className="h-3 w-3 mr-1" />Overdue</Badge>}
          </DialogTitle>
        </DialogHeader>

        <div className="grid sm:grid-cols-2 gap-3 text-sm">
          <div><span className="text-muted-foreground">Customer:</span> <strong>{t.customer_name}</strong> · {t.customer_email}</div>
          {t.customer_phone && <div><span className="text-muted-foreground">Phone:</span> {t.customer_phone}</div>}
        </div>

        <div className="grid grid-cols-3 gap-3">
          <Field label="Status">
            <Select value={t.status} onValueChange={(v) => update({ status: v as Status, ...(v === "resolved" && !t.resolution_summary ? {} : {}) })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{STATUSES.map((s) => <SelectItem key={s} value={s}>{s.replace(/_/g, " ")}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field label="Priority">
            <Select value={t.priority} onValueChange={(v) => update({ priority: v as Priority })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{PRIORITIES.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field label="Assigned to (email)">
            <Input value={t.assigned_to_email ?? ""} placeholder="agent@…" onBlur={(e) => update({ assigned_to_email: e.target.value || null })} onChange={(e) => setT({ ...t, assigned_to_email: e.target.value })} />
          </Field>
        </div>

        {t.sla_due_at && !["resolved","closed"].includes(t.status) && (
          <div className={`rounded-md p-2.5 text-xs flex items-center gap-2 ${overdue ? "bg-destructive/10 text-destructive" : "bg-warning/10 text-warning-foreground"}`}>
            <Clock className="h-3.5 w-3.5" />
            SLA {overdue ? `breached ${formatDistanceToNow(new Date(t.sla_due_at))} ago` : `due in ${slaHrsLeft}h`}
            {" · "}Status changed {formatDistanceToNow(new Date(t.status_changed_at), { addSuffix: true })}
          </div>
        )}

        <div>
          <Label className="text-xs uppercase tracking-wider text-muted-foreground">Description</Label>
          <p className="mt-1 text-sm whitespace-pre-wrap">{t.description}</p>
        </div>

        {t.resolution_summary && (
          <div className="rounded-md p-3 bg-success/10 border border-success/30 text-sm">
            <div className="text-xs uppercase tracking-wider text-success font-semibold mb-1">Resolution</div>
            <p className="whitespace-pre-wrap">{t.resolution_summary}</p>
          </div>
        )}

        <div className="flex gap-2 flex-wrap">
          <Button variant="outline" size="sm" onClick={() => update({ escalated: !t.escalated, escalated_at: t.escalated ? null : new Date().toISOString() })}>
            <Flag className="h-3.5 w-3.5 mr-2" />{t.escalated ? "Remove escalation" : "Escalate"}
          </Button>
          {t.status !== "resolved" && t.status !== "closed" && (
            <Button size="sm" onClick={() => setResolveOpen(true)}>
              <CheckCircle2 className="h-3.5 w-3.5 mr-2" />Mark Resolved
            </Button>
          )}
          <a href={`/ticket/${t.access_token}`} target="_blank" rel="noreferrer" className="inline-flex">
            <Button variant="ghost" size="sm">Customer view ↗</Button>
          </a>
        </div>

        <div className="border-t border-border pt-4">
          <h4 className="text-sm font-semibold mb-3">Conversation ({comments.length})</h4>
          <div className="space-y-2 mb-3 max-h-72 overflow-y-auto">
            {comments.map((c) => (
              <div key={c.id} className={`rounded-md p-3 text-sm border ${
                c.is_internal ? "bg-warning/5 border-warning/30" :
                c.is_customer ? "bg-primary/5 border-primary/20" : "bg-muted/40 border-border"
              }`}>
                <div className="text-xs text-muted-foreground mb-1 flex items-center justify-between gap-2">
                  <span className="font-medium flex items-center gap-1.5">
                    {c.is_internal && <Lock className="h-3 w-3" />}
                    {c.author_name || (c.is_customer ? "Customer" : "Support")}
                    {c.is_ai_suggested && <Badge variant="outline" className="text-[10px] py-0 px-1.5 ml-1"><Sparkles className="h-2.5 w-2.5 mr-1" />AI</Badge>}
                    {c.is_internal && <span className="text-warning-foreground">· internal</span>}
                  </span>
                  <span>{format(new Date(c.created_at), "MMM d, HH:mm")}</span>
                </div>
                <p className="whitespace-pre-wrap">{c.body}</p>
                {!c.is_internal && (
                  <button onClick={() => promoteToFaq(c)} className="text-[10px] text-primary hover:underline mt-1.5">+ Save to Knowledge Base</button>
                )}
              </div>
            ))}
            {comments.length === 0 && <div className="text-xs text-muted-foreground">No replies yet</div>}
          </div>
          <Textarea rows={3} value={body} onChange={(e) => setBody(e.target.value)} placeholder={isInternal ? "Internal note (not visible to customer)…" : "Reply to customer…"} />
          <div className="flex justify-between items-center mt-2 flex-wrap gap-2">
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={isInternal} onChange={(e) => setIsInternal(e.target.checked)} />
              Internal note (private)
            </label>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={aiSuggest} disabled={aiBusy}>
                <Sparkles className="h-3.5 w-3.5 mr-2" />{aiBusy ? "Drafting…" : "AI suggest"}
              </Button>
              <Button size="sm" onClick={addComment}><Send className="h-3.5 w-3.5 mr-2" />Send</Button>
            </div>
          </div>
        </div>

        {resolveOpen && <ResolveDialog ticket={t} onDone={(summary) => { void update({ status: "resolved", resolution_summary: summary, resolved_at: new Date().toISOString() }); setResolveOpen(false); }} onCancel={() => setResolveOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function ResolveDialog({ ticket, onDone, onCancel }: { ticket: Ticket; onDone: (s: string) => void; onCancel: () => void }) {
  const [summary, setSummary] = useState("");
  return (
    <Dialog open onOpenChange={onCancel}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Resolve Ticket T-{String(ticket.ticket_number).padStart(4, "0")}</DialogTitle></DialogHeader>
        <div>
          <Label className="text-xs">Resolution summary (sent to customer)</Label>
          <Textarea rows={4} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="What was done to resolve this?" />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel}>Cancel</Button>
          <Button onClick={() => { if (!summary.trim()) { toast.error("Add a summary"); return; } onDone(summary); }}>
            <CheckCircle2 className="h-4 w-4 mr-2" />Mark Resolved
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-1.5"><Label className="text-xs uppercase tracking-wider text-muted-foreground">{label}</Label>{children}</div>;
}
