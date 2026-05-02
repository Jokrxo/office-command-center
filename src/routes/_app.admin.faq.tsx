/* Admin FAQ management — review AI-suggested entries, publish/unpublish */
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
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
import { toast } from "sonner";
import { Plus, Eye, EyeOff, Trash2, Sparkles, BookOpen, Edit } from "lucide-react";

export const Route = createFileRoute("/_app/admin/faq")({ component: FaqAdminPage });

interface Faq {
  id: string; question: string; answer: string; category: string | null;
  published: boolean; ai_generated: boolean; view_count: number;
  created_at: string;
}

function FaqAdminPage() {
  const [rows, setRows] = useState<Faq[]>([]);
  const [filter, setFilter] = useState<"all" | "published" | "draft">("all");
  const [editing, setEditing] = useState<Faq | null>(null);
  const [openNew, setOpenNew] = useState(false);

  useEffect(() => { void load(); }, []);
  async function load() {
    const { data } = await supabase.from("faq").select("*").order("created_at", { ascending: false });
    setRows((data as Faq[] | null) ?? []);
  }

  const filtered = rows.filter((f) =>
    filter === "all" ? true : filter === "published" ? f.published : !f.published
  );

  const togglePublish = async (f: Faq) => {
    await supabase.from("faq").update({ published: !f.published }).eq("id", f.id);
    void load();
  };
  const remove = async (f: Faq) => {
    if (!confirm("Delete this FAQ?")) return;
    const { error } = await supabase.from("faq").delete().eq("id", f.id);
    if (error) return toast.error(error.message);
    void load();
  };

  return (
    <AppLayout title="Knowledge Base">
      <div className="flex justify-between items-center mb-5 gap-3 flex-wrap">
        <div className="flex gap-2">
          {(["all","published","draft"] as const).map((k) => (
            <button key={k} onClick={() => setFilter(k)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium border capitalize ${
                filter === k ? "bg-primary text-primary-foreground border-primary" : "bg-card border-border text-muted-foreground hover:bg-accent"
              }`}>
              {k} ({k === "all" ? rows.length : k === "published" ? rows.filter(r=>r.published).length : rows.filter(r=>!r.published).length})
            </button>
          ))}
        </div>
        <Button onClick={() => setOpenNew(true)}><Plus className="h-4 w-4 mr-2" />Add FAQ</Button>
      </div>

      {filtered.length === 0 ? (
        <Card className="p-12 text-center text-muted-foreground">
          <BookOpen className="h-10 w-10 mx-auto mb-3 opacity-40" />
          No FAQs yet. Resolve a ticket and use "Save to Knowledge Base" to populate.
        </Card>
      ) : (
        <div className="grid gap-3">
          {filtered.map((f) => (
            <Card key={f.id} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-1.5">
                    {f.published ? <Badge variant="outline" className="text-success border-success/30">Published</Badge> : <Badge variant="outline">Draft</Badge>}
                    {f.ai_generated && <Badge variant="outline" className="text-primary"><Sparkles className="h-3 w-3 mr-1" />AI</Badge>}
                    {f.category && <Badge variant="outline" className="capitalize">{f.category}</Badge>}
                  </div>
                  <h3 className="font-semibold text-sm mb-1">{f.question}</h3>
                  <p className="text-xs text-muted-foreground line-clamp-2 whitespace-pre-wrap">{f.answer}</p>
                </div>
                <div className="flex gap-1 shrink-0">
                  <Button variant="ghost" size="sm" onClick={() => setEditing(f)}><Edit className="h-3.5 w-3.5" /></Button>
                  <Button variant="ghost" size="sm" onClick={() => togglePublish(f)}>
                    {f.published ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => remove(f)}><Trash2 className="h-3.5 w-3.5 text-destructive" /></Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {(openNew || editing) && (
        <FaqForm faq={editing} onClose={() => { setEditing(null); setOpenNew(false); void load(); }} />
      )}
    </AppLayout>
  );
}

function FaqForm({ faq, onClose }: { faq: Faq | null; onClose: () => void }) {
  const [form, setForm] = useState({
    question: faq?.question ?? "",
    answer: faq?.answer ?? "",
    category: faq?.category ?? "general",
    published: faq?.published ?? false,
  });
  const submit = async () => {
    if (!form.question || !form.answer) { toast.error("Question and answer required"); return; }
    if (faq) {
      const { error } = await supabase.from("faq").update(form).eq("id", faq.id);
      if (error) return toast.error(error.message);
    } else {
      const { error } = await supabase.from("faq").insert(form);
      if (error) return toast.error(error.message);
    }
    toast.success("Saved");
    onClose();
  };
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-xl">
        <DialogHeader><DialogTitle>{faq ? "Edit FAQ" : "New FAQ"}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div><Label>Question</Label><Input value={form.question} onChange={(e) => setForm({...form, question: e.target.value})} /></div>
          <div><Label>Answer</Label><Textarea rows={6} value={form.answer} onChange={(e) => setForm({...form, answer: e.target.value})} /></div>
          <div><Label>Category</Label><Input value={form.category} onChange={(e) => setForm({...form, category: e.target.value})} /></div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.published} onChange={(e) => setForm({...form, published: e.target.checked})} />
            Published (visible to customers)
          </label>
        </div>
        <DialogFooter><Button onClick={submit}>Save</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
