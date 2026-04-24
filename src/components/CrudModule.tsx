import { useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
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
import { Plus, Search, Loader2, Trash2, Pencil } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";

export type FieldType = "text" | "textarea" | "number" | "date" | "datetime" | "select";

export interface Field {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: Array<{ value: string; label: string }>;
  placeholder?: string;
  hideInTable?: boolean;
  badge?: Record<string, string>; // value -> tone class
  width?: string;
}

interface Props {
  table: string;
  title: string;
  description?: string;
  fields: Field[];
  searchableFields?: string[];
  defaultSort?: { column: string; ascending?: boolean };
  emptyHint?: string;
  rowSummary?: (row: Record<string, unknown>) => ReactNode;
  headerExtras?: ReactNode;
}

type Row = Record<string, unknown> & { id: string; created_by?: string | null };

export function CrudModule({
  table, title, description, fields, searchableFields,
  defaultSort = { column: "created_at", ascending: false }, emptyHint,
}: Props) {
  const { user, isAdmin } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Row | null>(null);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => { void load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [table]);

  async function load() {
    setLoading(true);
    const { data, error } = await supabase
      .from(table as never)
      .select("*")
      .order(defaultSort.column, { ascending: defaultSort.ascending ?? false });
    if (error) toast.error(error.message);
    setRows((data as Row[]) ?? []);
    setLoading(false);
  }

  function openCreate() {
    setEditing(null);
    const init: Record<string, unknown> = {};
    fields.forEach((f) => { init[f.name] = ""; });
    setForm(init);
    setOpen(true);
  }

  function openEdit(row: Row) {
    setEditing(row);
    const init: Record<string, unknown> = {};
    fields.forEach((f) => {
      const v = row[f.name];
      if (f.type === "datetime" && typeof v === "string") {
        init[f.name] = v.slice(0, 16);
      } else if (f.type === "date" && typeof v === "string") {
        init[f.name] = v.slice(0, 10);
      } else {
        init[f.name] = v ?? "";
      }
    });
    setForm(init);
    setOpen(true);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const payload: Record<string, unknown> = {};
    for (const f of fields) {
      const v = form[f.name];
      if (v === "" || v === undefined || v === null) {
        payload[f.name] = null;
      } else if (f.type === "number") {
        payload[f.name] = Number(v);
      } else {
        payload[f.name] = v;
      }
    }
    if (!editing) payload.created_by = user?.id ?? null;

    const q = editing
      ? supabase.from(table as never).update(payload as never).eq("id", editing.id)
      : supabase.from(table as never).insert(payload as never);
    const { error } = await q;
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success(editing ? "Updated" : "Created");
    setOpen(false);
    void load();
  }

  async function remove(row: Row) {
    if (!confirm("Delete this entry? This cannot be undone.")) return;
    const { error } = await supabase.from(table as never).delete().eq("id", row.id);
    if (error) { toast.error(error.message); return; }
    toast.success("Deleted");
    void load();
  }

  const filtered = rows.filter((r) => {
    if (!search) return true;
    const fields = searchableFields ?? Object.keys(r);
    return fields.some((k) => String(r[k] ?? "").toLowerCase().includes(search.toLowerCase()));
  });

  const tableFields = fields.filter((f) => !f.hideInTable);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
          {description && <p className="text-sm text-muted-foreground mt-0.5">{description}</p>}
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="h-4 w-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search…" className="pl-8 h-9 w-56" />
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button onClick={openCreate} size="sm" className="gap-1.5">
                <Plus className="h-4 w-4" /> New
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{editing ? `Edit ${title}` : `New ${title}`}</DialogTitle>
              </DialogHeader>
              <form onSubmit={submit} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {fields.map((f) => (
                    <div key={f.name} className={`space-y-1.5 ${f.type === "textarea" ? "md:col-span-2" : ""}`}>
                      <Label htmlFor={f.name}>{f.label}{f.required && <span className="text-destructive ml-0.5">*</span>}</Label>
                      {f.type === "textarea" ? (
                        <Textarea id={f.name} value={String(form[f.name] ?? "")}
                          onChange={(e) => setForm({ ...form, [f.name]: e.target.value })}
                          required={f.required} placeholder={f.placeholder} rows={3} />
                      ) : f.type === "select" ? (
                        <Select value={String(form[f.name] ?? "")} onValueChange={(v) => setForm({ ...form, [f.name]: v })}>
                          <SelectTrigger><SelectValue placeholder={f.placeholder ?? "Select…"} /></SelectTrigger>
                          <SelectContent>
                            {f.options?.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      ) : (
                        <Input id={f.name}
                          type={f.type === "datetime" ? "datetime-local" : f.type}
                          value={String(form[f.name] ?? "")}
                          onChange={(e) => setForm({ ...form, [f.name]: e.target.value })}
                          required={f.required} placeholder={f.placeholder} />
                      )}
                    </div>
                  ))}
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
            {emptyHint ?? `No ${title.toLowerCase()} yet — click "New" to add the first one.`}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 border-b border-border">
                <tr>
                  {tableFields.map((f) => (
                    <th key={f.name} className="text-left px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{f.label}</th>
                  ))}
                  <th className="w-24" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.id} className="border-b border-border/60 hover:bg-muted/30 transition-colors">
                    {tableFields.map((f) => {
                      const v = r[f.name];
                      let display: ReactNode = v == null || v === "" ? <span className="text-muted-foreground/50">—</span> : String(v);
                      if (f.type === "date" && typeof v === "string") display = new Date(v).toLocaleDateString();
                      if (f.type === "datetime" && typeof v === "string") display = new Date(v).toLocaleString();
                      if (f.type === "number" && typeof v === "number") display = v.toLocaleString();
                      if (f.badge && typeof v === "string" && v) {
                        display = <Badge variant="secondary" className={f.badge[v] ?? ""}>{v.replace(/_/g, " ")}</Badge>;
                      }
                      return <td key={f.name} className="px-4 py-2.5 align-top">{display}</td>;
                    })}
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex gap-1">
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(r)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        {(isAdmin || r.created_by === user?.id) && (
                          <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:text-destructive"
                            onClick={() => remove(r)}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
