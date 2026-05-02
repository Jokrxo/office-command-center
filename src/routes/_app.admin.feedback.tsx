/* Admin Feedback dashboard */
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Star, MessageSquare, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";

export const Route = createFileRoute("/_app/admin/feedback")({ component: FeedbackPage });

interface Feedback {
  id: string; ticket_id: string; customer_email: string; rating: number;
  resolution_quality: string | null; suggestions: string | null; created_at: string;
}

function FeedbackPage() {
  const [rows, setRows] = useState<Feedback[]>([]);

  useEffect(() => { void load(); }, []);
  async function load() {
    const { data } = await supabase.from("feedback").select("*").order("created_at", { ascending: false });
    setRows((data as Feedback[] | null) ?? []);
  }

  const avg = rows.length ? rows.reduce((a, x) => a + x.rating, 0) / rows.length : 0;
  const dist = [5,4,3,2,1].map((r) => ({ rating: r, count: rows.filter(x => x.rating === r).length }));
  const max = Math.max(...dist.map(d => d.count), 1);

  const exportCsv = () => {
    const header = "date,rating,email,resolution_quality,suggestions";
    const csv = [header, ...rows.map(r =>
      [r.created_at, r.rating, r.customer_email,
       JSON.stringify(r.resolution_quality ?? ""), JSON.stringify(r.suggestions ?? "")].join(",")
    )].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = `feedback-${Date.now()}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppLayout title="Customer Feedback">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        <Card className="p-5 lg:col-span-1">
          <div className="text-xs uppercase tracking-wider text-muted-foreground font-medium mb-2">Average Rating</div>
          <div className="text-5xl font-bold tracking-tight">{avg.toFixed(1)}</div>
          <div className="flex gap-0.5 mt-2">
            {[1,2,3,4,5].map(n => <Star key={n} className={`h-5 w-5 ${n <= Math.round(avg) ? "fill-warning text-warning" : "text-muted-foreground/40"}`} />)}
          </div>
          <div className="text-xs text-muted-foreground mt-2">{rows.length} responses</div>
        </Card>
        <Card className="p-5 lg:col-span-2">
          <div className="flex justify-between items-center mb-3">
            <h3 className="text-sm font-semibold">Rating Distribution</h3>
            <Button variant="outline" size="sm" onClick={exportCsv}><Download className="h-3.5 w-3.5 mr-2" />Export CSV</Button>
          </div>
          <div className="space-y-2">
            {dist.map(d => (
              <div key={d.rating} className="flex items-center gap-3">
                <div className="text-xs w-6 text-muted-foreground">{d.rating}★</div>
                <div className="flex-1 h-2.5 bg-muted rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-primary to-primary-glow" style={{ width: `${d.count / max * 100}%` }} />
                </div>
                <div className="text-xs w-8 text-right text-muted-foreground">{d.count}</div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card>
        <div className="px-4 py-3 border-b border-border text-sm font-semibold">Recent Feedback</div>
        {rows.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-40" />No feedback yet
          </div>
        ) : (
          <div className="divide-y divide-border">
            {rows.map(r => (
              <div key={r.id} className="px-4 py-3">
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <div className="flex">
                      {[1,2,3,4,5].map(n => <Star key={n} className={`h-3.5 w-3.5 ${n <= r.rating ? "fill-warning text-warning" : "text-muted-foreground/30"}`} />)}
                    </div>
                    <span className="text-xs text-muted-foreground">{r.customer_email}</span>
                  </div>
                  <span className="text-xs text-muted-foreground">{format(new Date(r.created_at), "MMM d, yyyy")}</span>
                </div>
                {r.resolution_quality && <p className="text-sm mt-1">{r.resolution_quality}</p>}
                {r.suggestions && <p className="text-xs text-muted-foreground mt-1 italic">"{r.suggestions}"</p>}
              </div>
            ))}
          </div>
        )}
      </Card>
    </AppLayout>
  );
}
