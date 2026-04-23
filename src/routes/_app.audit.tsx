import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ShieldCheck } from "lucide-react";
import { format } from "date-fns";

export const Route = createFileRoute("/_app/audit")({ component: AuditPage });

interface AuditRow {
  id: string; user_id: string | null; user_email: string | null; module: string;
  record_id: string | null; action: string; old_value: unknown; new_value: unknown; created_at: string;
}

function AuditPage() {
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [moduleFilter, setModuleFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => { load(); }, []);
  async function load() {
    const { data } = await supabase.from("audit_log").select("*").order("created_at", { ascending: false }).limit(500);
    setRows((data as AuditRow[] | null) ?? []);
  }

  const modules = Array.from(new Set(rows.map((r) => r.module)));
  const filtered = rows.filter((r) => {
    if (moduleFilter !== "all" && r.module !== moduleFilter) return false;
    if (search && !`${r.user_email} ${r.module} ${r.action} ${r.record_id}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const actionColor: Record<string, string> = {
    insert: "bg-success/15 text-success", create: "bg-success/15 text-success",
    update: "bg-chart-2/15 text-chart-2",
    delete: "bg-destructive/15 text-destructive",
    login: "bg-primary/15 text-primary",
  };

  return (
    <AppLayout title="Audit Trail">
      <Card className="p-4 mb-4 flex gap-3 items-center flex-wrap">
        <div className="flex items-center gap-2 text-sm font-medium"><ShieldCheck className="h-4 w-4 text-primary" />Immutable log · {rows.length} entries</div>
        <div className="ml-auto flex gap-2 items-center">
          <Select value={moduleFilter} onValueChange={setModuleFilter}>
            <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All modules</SelectItem>
              {modules.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
            </SelectContent>
          </Select>
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search user, action…" className="w-64" />
        </div>
      </Card>

      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="text-left px-4 py-3">When</th>
              <th className="text-left px-4 py-3">User</th>
              <th className="text-left px-4 py-3">Module</th>
              <th className="text-left px-4 py-3">Action</th>
              <th className="text-left px-4 py-3">Record</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => (
              <>
                <tr key={r.id} onClick={() => setExpanded(expanded === r.id ? null : r.id)} className="border-t border-border cursor-pointer hover:bg-accent/40">
                  <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">{format(new Date(r.created_at), "MMM d, HH:mm:ss")}</td>
                  <td className="px-4 py-3 text-xs">{r.user_email ?? "—"}</td>
                  <td className="px-4 py-3"><span className="text-xs font-mono bg-muted px-2 py-0.5 rounded">{r.module}</span></td>
                  <td className="px-4 py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${actionColor[r.action] ?? "bg-muted"}`}>{r.action}</span></td>
                  <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{r.record_id?.slice(0, 8)}…</td>
                </tr>
                {expanded === r.id && (
                  <tr key={r.id + "-x"} className="border-t border-border bg-muted/30">
                    <td colSpan={5} className="px-4 py-3">
                      <div className="grid grid-cols-2 gap-4 text-xs">
                        <div>
                          <div className="font-semibold mb-1 uppercase text-muted-foreground">Old value</div>
                          <pre className="bg-card border border-border rounded p-2 overflow-x-auto max-h-48">{JSON.stringify(r.old_value, null, 2)}</pre>
                        </div>
                        <div>
                          <div className="font-semibold mb-1 uppercase text-muted-foreground">New value</div>
                          <pre className="bg-card border border-border rounded p-2 overflow-x-auto max-h-48">{JSON.stringify(r.new_value, null, 2)}</pre>
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
              </>
            ))}
            {filtered.length === 0 && <tr><td colSpan={5} className="text-center py-12 text-muted-foreground">No audit entries</td></tr>}
          </tbody>
        </table>
      </Card>
    </AppLayout>
  );
}
