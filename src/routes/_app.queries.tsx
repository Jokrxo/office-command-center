import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Plus, MessageSquare, Flag, Send } from "lucide-react";
import { format } from "date-fns";
import { Attachments } from "@/components/Attachments";

export const Route = createFileRoute("/_app/queries")({ component: QueriesPage });

type Status = "new" | "in_progress" | "waiting_on_client" | "resolved" | "closed";
type Priority = "low" | "medium" | "high" | "critical";

interface Query {
  id: string;
  query_number: number;
  client_name: string;
  client_contact: string | null;
  category: string;
  priority: Priority;
  status: Status;
  description: string;
  internal_notes: string | null;
  escalated: boolean;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
  assigned_to: string | null;
  created_by: string | null;
}
interface Comment {
  id: string;
  query_id: string;
  author_id: string | null;
  body: string;
  created_at: string;
}

const STATUSES: Status[] = ["new", "in_progress", "waiting_on_client", "resolved", "closed"];
const PRIORITIES: Priority[] = ["low", "medium", "high", "critical"];
const CATEGORIES = ["Billing", "Technical", "Account", "Service Request", "Complaint", "General"];

const statusBadge: Record<Status, string> = {
  new: "bg-primary/15 text-primary",
  in_progress: "bg-chart-2/15 text-chart-2",
  waiting_on_client: "bg-warning/20 text-warning-foreground",
  resolved: "bg-success/15 text-success",
  closed: "bg-muted text-muted-foreground",
};
const priorityBadge: Record<Priority, string> = {
  low: "bg-muted text-muted-foreground",
  medium: "bg-chart-2/15 text-chart-2",
  high: "bg-warning/20 text-warning-foreground",
  critical: "bg-destructive/15 text-destructive",
};

function QueriesPage() {
  const [rows, setRows] = useState<Query[]>([]);
  const [filter, setFilter] = useState<Status | "all">("all");
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Query | null>(null);

  useEffect(() => { void load(); }, []);
  async function load() {
    const { data } = await supabase.from("queries").select("*").order("created_at", { ascending: false });
    setRows((data as Query[] | null) ?? []);
  }

  const filtered = rows.filter((r) => filter === "all" || r.status === filter);

  return (
    <AppLayout title="Client Queries">
      <div className="flex items-center justify-between mb-5 gap-3 flex-wrap">
        <div className="flex gap-2 flex-wrap">
          <FilterChip active={filter === "all"} onClick={() => setFilter("all")}>All ({rows.length})</FilterChip>
          {STATUSES.map((s) => (
            <FilterChip key={s} active={filter === s} onClick={() => setFilter(s)}>
              {s.replace(/_/g, " ")} ({rows.filter((r) => r.status === s).length})
            </FilterChip>
          ))}
        </div>
        <NewQueryDialog open={open} setOpen={setOpen} onCreated={load} />
      </div>

      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="text-left px-4 py-3">#</th>
              <th className="text-left px-4 py-3">Client</th>
              <th className="text-left px-4 py-3">Category</th>
              <th className="text-left px-4 py-3">Priority</th>
              <th className="text-left px-4 py-3">Status</th>
              <th className="text-left px-4 py-3">Created</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {filtered.map((q) => (
              <tr key={q.id} className="border-t border-border hover:bg-accent/40 cursor-pointer" onClick={() => setSelected(q)}>
                <td className="px-4 py-3 font-mono text-xs text-muted-foreground">Q{String(q.query_number).padStart(4, "0")}</td>
                <td className="px-4 py-3 font-medium flex items-center gap-2">
                  {q.escalated && <Flag className="h-3.5 w-3.5 text-destructive" />}
                  {q.client_name}
                </td>
                <td className="px-4 py-3 text-muted-foreground">{q.category}</td>
                <td className="px-4 py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${priorityBadge[q.priority]}`}>{q.priority}</span></td>
                <td className="px-4 py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusBadge[q.status]}`}>{q.status.replace(/_/g, " ")}</span></td>
                <td className="px-4 py-3 text-muted-foreground text-xs">{format(new Date(q.created_at), "MMM d, HH:mm")}</td>
                <td />
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={7} className="text-center py-12 text-muted-foreground"><MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-40" />No queries</td></tr>
            )}
          </tbody>
        </table>
      </Card>

      {selected && <QueryDetailDialog query={selected} onClose={() => { setSelected(null); void load(); }} />}
    </AppLayout>
  );
}

function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className={`px-3 py-1.5 rounded-md text-xs font-medium border capitalize ${active ? "bg-primary text-primary-foreground border-primary" : "bg-card border-border text-muted-foreground hover:bg-accent"}`}>
      {children}
    </button>
  );
}

function NewQueryDialog({ open, setOpen, onCreated }: { open: boolean; setOpen: (v: boolean) => void; onCreated: () => void }) {
  const [form, setForm] = useState({
    client_name: "", client_contact: "", category: "General",
    priority: "medium" as Priority, description: "",
  });
  const submit = async () => {
    if (!form.client_name || !form.description) { toast.error("Client and description required"); return; }
    const { data: { user } } = await supabase.auth.getUser();
    const { error } = await supabase.from("queries").insert({ ...form, created_by: user?.id });
    if (error) return toast.error(error.message);
    toast.success("Query created");
    setOpen(false); onCreated();
    setForm({ client_name: "", client_contact: "", category: "General", priority: "medium", description: "" });
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button><Plus className="h-4 w-4 mr-2" />New Query</Button></DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>New Client Query</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Client name"><Input value={form.client_name} onChange={(e) => setForm({ ...form, client_name: e.target.value })} /></Field>
            <Field label="Contact"><Input value={form.client_contact} onChange={(e) => setForm({ ...form, client_contact: e.target.value })} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Category">
              <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="Priority">
              <Select value={form.priority} onValueChange={(v) => setForm({ ...form, priority: v as Priority })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{PRIORITIES.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
          </div>
          <Field label="Description"><Textarea rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
        </div>
        <DialogFooter><Button onClick={submit}>Create Query</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function QueryDetailDialog({ query, onClose }: { query: Query; onClose: () => void }) {
  const [q, setQ] = useState(query);
  const [comments, setComments] = useState<Comment[]>([]);
  const [body, setBody] = useState("");

  useEffect(() => {
    void supabase.from("query_comments").select("*").eq("query_id", q.id).order("created_at")
      .then(({ data }) => setComments((data as Comment[] | null) ?? []));
  }, [q.id]);

  const update = async (patch: Partial<Query>) => {
    const updates = { ...patch } as Partial<Query>;
    if (patch.status === "resolved" && !q.resolved_at) updates.resolved_at = new Date().toISOString();
    const { error } = await supabase.from("queries").update(updates).eq("id", q.id);
    if (error) return toast.error(error.message);
    setQ({ ...q, ...updates });
    toast.success("Updated");
  };

  const addComment = async () => {
    if (!body.trim()) return;
    const { data: { user } } = await supabase.auth.getUser();
    const { data, error } = await supabase.from("query_comments")
      .insert({ query_id: q.id, body, author_id: user?.id }).select().single();
    if (error) return toast.error(error.message);
    setComments([...comments, data as Comment]);
    setBody("");
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="font-mono text-sm text-muted-foreground">Q{String(q.query_number).padStart(4, "0")}</span>
            {q.client_name}
            {q.escalated && <Badge variant="destructive" className="ml-2">Escalated</Badge>}
          </DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-3 gap-3">
          <Field label="Status">
            <Select value={q.status} onValueChange={(v) => update({ status: v as Status })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{STATUSES.map((s) => <SelectItem key={s} value={s}>{s.replace(/_/g, " ")}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field label="Priority">
            <Select value={q.priority} onValueChange={(v) => update({ priority: v as Priority })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{PRIORITIES.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field label="Category">
            <Select value={q.category} onValueChange={(v) => update({ category: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
        </div>

        <div>
          <Label className="text-xs uppercase tracking-wider text-muted-foreground">Description</Label>
          <p className="mt-1 text-sm whitespace-pre-wrap">{q.description}</p>
        </div>
        {q.client_contact && <div className="text-sm"><span className="text-muted-foreground">Contact: </span>{q.client_contact}</div>}

        <Button variant="outline" size="sm" onClick={() => update({ escalated: !q.escalated })}>
          <Flag className="h-3.5 w-3.5 mr-2" />{q.escalated ? "Remove escalation" : "Escalate"}
        </Button>

        <div className="border-t border-border pt-4">
          <h4 className="text-sm font-semibold mb-3">Comments ({comments.length})</h4>
          <div className="space-y-2 mb-3 max-h-60 overflow-y-auto">
            {comments.map((c) => (
              <div key={c.id} className="bg-muted/40 rounded-md p-3 text-sm">
                <div className="text-xs text-muted-foreground mb-1">{format(new Date(c.created_at), "MMM d, yyyy HH:mm")}</div>
                {c.body}
              </div>
            ))}
            {comments.length === 0 && <div className="text-xs text-muted-foreground">No comments yet</div>}
          </div>
          <div className="flex gap-2">
            <Textarea rows={2} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write a comment…" />
            <Button onClick={addComment}><Send className="h-4 w-4" /></Button>
        </div>

        <Attachments queryId={q.id} />
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-1.5"><Label className="text-xs uppercase tracking-wider text-muted-foreground">{label}</Label>{children}</div>;
}
