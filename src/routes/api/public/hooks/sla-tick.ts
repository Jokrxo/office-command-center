// SLA auto-advance cron: called every 5 min by pg_cron
import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";

export const Route = createFileRoute("/api/public/hooks/sla-tick")({
  server: {
    handlers: {
      POST: async () => {
        const supabase = createClient(
          process.env.SUPABASE_URL ?? import.meta.env.VITE_SUPABASE_URL!,
          process.env.SUPABASE_SERVICE_ROLE_KEY!,
          { auth: { autoRefreshToken: false, persistSession: false } },
        );

        const { data: configs } = await supabase.from("ticket_status_config").select("status,next_status,timeframe_hours");
        const cfgMap = new Map((configs ?? []).map((c) => [c.status, c]));

        const { data: due } = await supabase
          .from("tickets")
          .select("id, ticket_number, status, customer_email, subject, assigned_to_email, escalated, sla_due_at")
          .lte("sla_due_at", new Date().toISOString())
          .not("status", "in", "(resolved,closed)");

        let advanced = 0;
        let escalated = 0;

        for (const t of due ?? []) {
          const cfg = cfgMap.get(t.status);
          const nextStatus = cfg?.next_status;
          if (nextStatus) {
            await supabase.from("tickets").update({ status: nextStatus }).eq("id", t.id);
            advanced++;
          } else if (!t.escalated) {
            await supabase.from("tickets").update({ escalated: true, escalated_at: new Date().toISOString() }).eq("id", t.id);
            escalated++;
          }
        }

        return Response.json({ ok: true, processed: due?.length ?? 0, advanced, escalated, at: new Date().toISOString() });
      },
    },
  },
});
