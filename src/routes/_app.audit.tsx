import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription,
} from "@/components/ui/sheet";
import {
  ShieldCheck, Search, Download, Filter, X, ChevronRight,
  Plus, Pencil, Trash2, LogIn, Activity, User as UserIcon,
} from "lucide-react";
import { format, isAfter, isBefore, parseISO, subDays, startOfDay } from "date-fns";

export const Route = createFileRoute("/_app/audit")({ component: AuditPage });

interface AuditRow {
  id: string;
  user_id: string | null;
  user_email: string | null;
  module: string;
  record_id: string | null;
  action: string;
  old_value: Record<string, unknown> | null;
  new_value: Record<string, unknown> | null;
  created_at: string;
}

type ActionKind = "insert" | "update" | "delete" | "login" | string;

const ACTION_META: Record<string, { label: string; tone: string; Icon: typeof Plus }> = {
  insert: { label: "Created", tone: "bg-success/15 text-success border-success/30", Icon: Plus },
  create: { label: "Created", tone: "bg-success/15 text-success border-success/30", Icon: Plus },
  update: { label: "Updated", tone: "bg-chart-2/15 text-chart-2 border-chart-2/30", Icon: Pencil },
  delete: { label: "Deleted", tone: "bg-destructive/15 text-destructive border-destructive/30", Icon: Trash2 },
  login:  { label: "Login",   tone: "bg-primary/10 text-primary border-primary/20", Icon: LogIn },
};

const HIDDEN_DIFF_KEYS = new Set(["updated_at", "created_at", "id"]);

function AuditPage() {
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [moduleFilter, setModuleFilter] = useState("all");
  const [userFilter, setUserFilter] = useState("all");
  const [actionFilter, setActionFilter] = useState("all");
  const [range, setRange] = useState<"24h" | "7d" | "30d" | "all" | "custom">("7d");
  const [fromDate, setFromDate] = useState<string>("");
  const [toDate, setToDate] = useState<string>("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<AuditRow | null>(null);

  useEffect(() => { void load(); }, []);

  async function load() {
    setLoading(true);
    const { data } = await supabase
      .from("audit_log")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(1000);
    setRows((data as AuditRow[] | null) ?? []);
    setLoading(false);
  }

  const modules = useMemo(
    () => Array.from(new Set(rows.map((r) => r.module))).sort(),
    [rows],
  );
  const users = useMemo(
    () => Array.from(new Set(rows.map((r) => r.user_email).filter(Boolean) as string[])).sort(),
    [rows],
  );
  const actions = useMemo(
    () => Array.from(new Set(rows.map((r) => r.action))).sort(),
    [rows],
  );

  const filtered = useMemo(() => {
    const now = new Date();
    let fromCutoff: Date | null = null;
    let toCutoff: Date | null = null;
    if (range === "24h") fromCutoff = subDays(now, 1);
    else if (range === "7d") fromCutoff = subDays(now, 7);
    else if (range === "30d") fromCutoff = subDays(now, 30);
    else if (range === "custom") {
      if (fromDate) fromCutoff = startOfDay(parseISO(fromDate));
      if (toDate) toCutoff = parseISO(toDate + "T23:59:59");
    }

    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (moduleFilter !== "all" && r.module !== moduleFilter) return false;
      if (userFilter !== "all" && r.user_email !== userFilter) return false;
      if (actionFilter !== "all" && r.action !== actionFilter) return false;
      const ts = parseISO(r.created_at);
      if (fromCutoff && isBefore(ts, fromCutoff)) return false;
      if (toCutoff && isAfter(ts, toCutoff)) return false;
      if (q) {
        const blob = `${r.user_email ?? ""} ${r.module} ${r.action} ${r.record_id ?? ""}`.toLowerCase();
        if (!blob.includes(q)) return false;
      }
      return true;
    });
  }, [rows, moduleFilter, userFilter, actionFilter, range, fromDate, toDate, search]);

  const stats = useMemo(() => {
    const total = filtered.length;
    const byAction: Record<string, number> = {};
    filtered.forEach((r) => { byAction[r.action] = (byAction[r.action] ?? 0) + 1; });
    return { total, byAction };
  }, [filtered]);

  function clearFilters() {
    setModuleFilter("all"); setUserFilter("all"); setActionFilter("all");
    setRange("7d"); setFromDate(""); setToDate(""); setSearch("");
  }

  function exportCsv() {
    const headers = ["When", "User", "Module", "Action", "Record ID"];
    const lines = [
      headers.join(","),
      ...filtered.map((r) => [
        new Date(r.created_at).toISOString(),
        r.user_email ?? "",
        r.module,
        r.action,
        r.record_id ?? "",
      ].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `audit-trail-${format(new Date(), "yyyyMMdd-HHmm")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const activeFilterCount =
    (moduleFilter !== "all" ? 1 : 0) +
    (userFilter !== "all" ? 1 : 0) +
    (actionFilter !== "all" ? 1 : 0) +
    (range !== "7d" ? 1 : 0) +
    (search ? 1 : 0);

  return (
    <AppLayout title="Audit Trail">
      {/* KPI strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
        <KPI icon={<Activity className="h-4 w-4" />} label="Events shown" value={stats.total} />
        <KPI icon={<Plus className="h-4 w-4" />} label="Created"
          value={(stats.byAction.insert ?? 0) + (stats.byAction.create ?? 0)} tone="success" />
        <KPI icon={<Pencil className="h-4 w-4" />} label="Updated" value={stats.byAction.update ?? 0} tone="chart" />
        <KPI icon={<Trash2 className="h-4 w-4" />} label="Deleted" value={stats.byAction.delete ?? 0} tone="destructive" />
      </div>

      {/* Filter bar */}
      <Card className="p-3 mb-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground pr-2 border-r border-border mr-1">
            <ShieldCheck className="h-4 w-4 text-primary" />
            <span className="font-medium">Immutable log</span>
          </div>

          <div className="relative">
            <Search className="h-4 w-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search user, record, action…"
              className="pl-8 h-9 w-64"
            />
          </div>

          <Select value={moduleFilter} onValueChange={setModuleFilter}>
            <SelectTrigger className="w-40 h-9"><SelectValue placeholder="Module" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All modules</SelectItem>
              {modules.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
            </SelectContent>
          </Select>

          <Select value={userFilter} onValueChange={setUserFilter}>
            <SelectTrigger className="w-52 h-9"><SelectValue placeholder="User" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All users</SelectItem>
              {users.map((u) => <SelectItem key={u} value={u}>{u}</SelectItem>)}
            </SelectContent>
          </Select>

          <Select value={actionFilter} onValueChange={setActionFilter}>
            <SelectTrigger className="w-36 h-9"><SelectValue placeholder="Action" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All actions</SelectItem>
              {actions.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}
            </SelectContent>
          </Select>

          <Select value={range} onValueChange={(v) => setRange(v as typeof range)}>
            <SelectTrigger className="w-36 h-9"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="24h">Last 24 hours</SelectItem>
              <SelectItem value="7d">Last 7 days</SelectItem>
              <SelectItem value="30d">Last 30 days</SelectItem>
              <SelectItem value="all">All time</SelectItem>
              <SelectItem value="custom">Custom range</SelectItem>
            </SelectContent>
          </Select>

          {range === "custom" && (
            <>
              <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="h-9 w-40" />
              <span className="text-xs text-muted-foreground">→</span>
              <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="h-9 w-40" />
            </>
          )}

          <div className="ml-auto flex items-center gap-2">
            {activeFilterCount > 0 && (
              <Button variant="ghost" size="sm" onClick={clearFilters} className="h-9 gap-1">
                <X className="h-3.5 w-3.5" /> Clear
                <Badge variant="secondary" className="ml-1 h-5 px-1.5">{activeFilterCount}</Badge>
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={exportCsv} className="h-9 gap-1.5" disabled={!filtered.length}>
              <Download className="h-3.5 w-3.5" /> Export CSV
            </Button>
          </div>
        </div>
      </Card>

      {/* Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 border-b border-border">
              <tr>
                <th className="text-left px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">When</th>
                <th className="text-left px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">User</th>
                <th className="text-left px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Module</th>
                <th className="text-left px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Action</th>
                <th className="text-left px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Record</th>
                <th className="text-left px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Summary</th>
                <th className="w-10" />
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="text-center py-12 text-muted-foreground">Loading audit entries…</td></tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-16 text-muted-foreground">
                    <Filter className="h-6 w-6 mx-auto mb-2 opacity-40" />
                    No audit entries match the current filters.
                  </td>
                </tr>
              ) : filtered.map((r) => {
                const meta = ACTION_META[r.action] ?? { label: r.action, tone: "bg-muted text-muted-foreground", Icon: Activity };
                const Icon = meta.Icon;
                const summary = summarise(r);
                return (
                  <tr
                    key={r.id}
                    onClick={() => setSelected(r)}
                    className="border-b border-border/60 hover:bg-muted/30 transition-colors cursor-pointer"
                  >
                    <td className="px-4 py-2.5 text-xs text-muted-foreground whitespace-nowrap">
                      {format(parseISO(r.created_at), "MMM d, HH:mm:ss")}
                    </td>
                    <td className="px-4 py-2.5 text-xs">
                      <div className="flex items-center gap-1.5">
                        <UserIcon className="h-3 w-3 text-muted-foreground" />
                        {r.user_email ?? <span className="text-muted-foreground/60">system</span>}
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="text-xs font-mono bg-muted px-1.5 py-0.5 rounded">{r.module}</span>
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge variant="outline" className={`${meta.tone} font-medium gap-1`}>
                        <Icon className="h-3 w-3" />{meta.label}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-muted-foreground">
                      {r.record_id ? `${r.record_id.slice(0, 8)}…` : "—"}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground max-w-xs truncate">
                      {summary}
                    </td>
                    <td className="px-2 py-2.5 text-muted-foreground">
                      <ChevronRight className="h-4 w-4" />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Drill-down */}
      <Sheet open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <SheetContent className="w-full sm:max-w-2xl overflow-y-auto">
          {selected && <DrillDown row={selected} />}
        </SheetContent>
      </Sheet>
    </AppLayout>
  );
}

function KPI({
  icon, label, value, tone,
}: { icon: React.ReactNode; label: string; value: number; tone?: "success" | "destructive" | "chart" }) {
  const t =
    tone === "success" ? "text-success bg-success/10"
    : tone === "destructive" ? "text-destructive bg-destructive/10"
    : tone === "chart" ? "text-chart-2 bg-chart-2/10"
    : "text-primary bg-primary/10";
  return (
    <Card className="p-3.5">
      <div className="flex items-center gap-3">
        <div className={`h-8 w-8 rounded-md flex items-center justify-center ${t}`}>{icon}</div>
        <div>
          <div className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{label}</div>
          <div className="text-xl font-semibold tracking-tight">{value.toLocaleString()}</div>
        </div>
      </div>
    </Card>
  );
}

function summarise(r: AuditRow): string {
  if (r.action === "delete" && r.old_value) {
    return pickLabel(r.old_value) ?? "Record removed";
  }
  if (r.action === "insert" && r.new_value) {
    return pickLabel(r.new_value) ?? "Record created";
  }
  if (r.action === "update" && r.old_value && r.new_value) {
    const changed = diffKeys(r.old_value, r.new_value);
    if (changed.length === 0) return "No tracked field changes";
    if (changed.length <= 3) return `Changed: ${changed.join(", ")}`;
    return `Changed: ${changed.slice(0, 3).join(", ")} +${changed.length - 3} more`;
  }
  return "—";
}

function pickLabel(obj: Record<string, unknown>): string | null {
  for (const k of ["title", "name", "full_name", "client_name", "system_name", "asset_tag", "employee", "category", "register_name", "activity"]) {
    const v = obj[k];
    if (typeof v === "string" && v) return v;
  }
  return null;
}

function diffKeys(a: Record<string, unknown>, b: Record<string, unknown>): string[] {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  const changed: string[] = [];
  keys.forEach((k) => {
    if (HIDDEN_DIFF_KEYS.has(k)) return;
    if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) changed.push(k);
  });
  return changed;
}

function fmtVal(v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

function DrillDown({ row }: { row: AuditRow }) {
  const meta = ACTION_META[row.action] ?? { label: row.action, tone: "bg-muted text-muted-foreground", Icon: Activity };
  const Icon = meta.Icon;
  const isUpdate = row.action === "update" && row.old_value && row.new_value;
  const isDelete = row.action === "delete";
  const isInsert = row.action === "insert" || row.action === "create";

  const allKeys = useMemo(() => {
    const keys = new Set<string>([
      ...Object.keys(row.old_value ?? {}),
      ...Object.keys(row.new_value ?? {}),
    ]);
    HIDDEN_DIFF_KEYS.forEach((k) => keys.delete(k));
    return Array.from(keys).sort();
  }, [row]);

  const changedKeys = isUpdate
    ? new Set(diffKeys(row.old_value ?? {}, row.new_value ?? {}))
    : new Set(allKeys);

  return (
    <>
      <SheetHeader className="pb-4 border-b border-border">
        <div className="flex items-center gap-2">
          <Badge variant="outline" className={`${meta.tone} font-medium gap-1`}>
            <Icon className="h-3 w-3" />{meta.label}
          </Badge>
          <span className="text-xs font-mono bg-muted px-1.5 py-0.5 rounded">{row.module}</span>
        </div>
        <SheetTitle className="text-base">
          {pickLabel((row.new_value ?? row.old_value ?? {}) as Record<string, unknown>) ?? "Audit entry"}
        </SheetTitle>
        <SheetDescription className="text-xs space-y-0.5">
          <div>{format(parseISO(row.created_at), "PPpp")}</div>
          <div>by <span className="font-medium text-foreground">{row.user_email ?? "system"}</span></div>
          {row.record_id && <div className="font-mono text-[11px]">record: {row.record_id}</div>}
        </SheetDescription>
      </SheetHeader>

      <div className="py-4 space-y-3">
        <div className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">
          {isUpdate ? "Field-level diff" : isDelete ? "Removed record" : "Created record"}
        </div>

        {allKeys.length === 0 ? (
          <div className="text-sm text-muted-foreground italic">No payload data available.</div>
        ) : (
          <div className="rounded-md border border-border overflow-hidden">
            <table className="w-full text-xs">
              <thead className="bg-muted/40">
                <tr>
                  <th className="text-left px-3 py-2 font-semibold w-1/4">Field</th>
                  <th className="text-left px-3 py-2 font-semibold">Before</th>
                  <th className="text-left px-3 py-2 font-semibold">After</th>
                </tr>
              </thead>
              <tbody>
                {allKeys.map((k) => {
                  const oldV = row.old_value?.[k];
                  const newV = row.new_value?.[k];
                  const changed = changedKeys.has(k);
                  return (
                    <tr key={k} className={`border-t border-border/60 ${changed ? "" : "opacity-60"}`}>
                      <td className="px-3 py-2 font-mono text-[11px] align-top text-muted-foreground">{k}</td>
                      <td className={`px-3 py-2 align-top ${changed && (isUpdate || isDelete) ? "bg-destructive/5" : ""}`}>
                        <span className={changed && (isUpdate || isDelete) ? "text-destructive" : ""}>
                          {isInsert ? <span className="text-muted-foreground/50">—</span> : fmtVal(oldV)}
                        </span>
                      </td>
                      <td className={`px-3 py-2 align-top ${changed && (isUpdate || isInsert) ? "bg-success/5" : ""}`}>
                        <span className={changed && (isUpdate || isInsert) ? "text-success font-medium" : ""}>
                          {isDelete ? <span className="text-muted-foreground/50">—</span> : fmtVal(newV)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <details className="text-xs">
          <summary className="cursor-pointer text-muted-foreground hover:text-foreground select-none">
            Raw JSON payloads
          </summary>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-2">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-1">Old</div>
              <pre className="bg-card border border-border rounded p-2 overflow-x-auto max-h-72 text-[11px]">
                {JSON.stringify(row.old_value, null, 2)}
              </pre>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-1">New</div>
              <pre className="bg-card border border-border rounded p-2 overflow-x-auto max-h-72 text-[11px]">
                {JSON.stringify(row.new_value, null, 2)}
              </pre>
            </div>
          </div>
        </details>
      </div>
    </>
  );
}
