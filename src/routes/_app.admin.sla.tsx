/* Admin SLA settings — configure timeframes per status */
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Clock, Save } from "lucide-react";

export const Route = createFileRoute("/_app/admin/sla")({ component: SlaSettings });

interface Cfg { status: string; timeframe_hours: number; next_status: string | null; description: string | null }

function SlaSettings() {
  const [rows, setRows] = useState<Cfg[]>([]);
  const [edits, setEdits] = useState<Record<string, number>>({});

  useEffect(() => { void load(); }, []);
  async function load() {
    const { data } = await supabase.from("ticket_status_config").select("*").order("timeframe_hours");
    setRows((data as Cfg[] | null) ?? []);
  }

  const save = async () => {
    for (const [status, hours] of Object.entries(edits)) {
      await supabase.from("ticket_status_config").update({ timeframe_hours: hours }).eq("status", status as "new");
    }
    setEdits({});
    toast.success("SLA timeframes saved");
    void load();
  };

  return (
    <AppLayout title="SLA Configuration">
      <Card className="max-w-2xl p-6">
        <div className="flex items-center gap-2 mb-1">
          <Clock className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-semibold">Status Timeframes</h2>
        </div>
        <p className="text-sm text-muted-foreground mb-5">
          When a ticket exceeds its timeframe, it auto-advances to the next status and the assignee + admin are notified.
          A scheduled job checks every 5 minutes.
        </p>
        <div className="space-y-3">
          {rows.map((r) => (
            <div key={r.status} className="grid grid-cols-12 gap-3 items-center">
              <div className="col-span-3 capitalize font-medium text-sm">{r.status.replace(/_/g, " ")}</div>
              <div className="col-span-3">
                <div className="flex items-center gap-2">
                  <Input type="number" min={0} className="w-24"
                    value={edits[r.status] ?? r.timeframe_hours}
                    onChange={(e) => setEdits({...edits, [r.status]: parseInt(e.target.value) || 0})} />
                  <span className="text-xs text-muted-foreground">hours</span>
                </div>
              </div>
              <div className="col-span-3 text-xs text-muted-foreground">
                {r.next_status ? `→ ${r.next_status.replace(/_/g, " ")}` : "(final)"}
              </div>
              <div className="col-span-3 text-xs text-muted-foreground italic truncate">{r.description}</div>
            </div>
          ))}
        </div>
        <div className="mt-6 flex justify-end">
          <Button onClick={save} disabled={!Object.keys(edits).length}>
            <Save className="h-4 w-4 mr-2" />Save Changes
          </Button>
        </div>
      </Card>
    </AppLayout>
  );
}

function _l(){} // ignore unused Label
void _l; void Label;
