// Twilio-compatible Voice webhook for VoIP call logging.
// Accepts application/x-www-form-urlencoded (Twilio default) OR JSON (simulator).
// Real Twilio: configure two webhook URLs in the phone-number console:
//   - "A CALL COMES IN" → POST {origin}/api/public/hooks/twilio-voice
//   - "CALL STATUS CHANGES" → POST {origin}/api/public/hooks/twilio-voice
import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";

// Map Twilio CallStatus → our internal status
function mapStatus(twilioStatus: string): string {
  switch ((twilioStatus || "").toLowerCase()) {
    case "ringing":
    case "queued":
    case "initiated":
      return "ringing";
    case "in-progress":
    case "answered":
      return "answered";
    case "completed":
      return "answered"; // completed after answer
    case "no-answer":
    case "busy":
      return "missed";
    case "failed":
    case "canceled":
      return "dropped";
    default:
      return twilioStatus || "ringing";
  }
}

async function parseBody(request: Request): Promise<Record<string, string>> {
  const ct = request.headers.get("content-type") ?? "";
  if (ct.includes("application/json")) {
    const j = await request.json();
    return Object.fromEntries(Object.entries(j).map(([k, v]) => [k, String(v ?? "")]));
  }
  const text = await request.text();
  const params = new URLSearchParams(text);
  const out: Record<string, string> = {};
  params.forEach((v, k) => { out[k] = v; });
  return out;
}

export const Route = createFileRoute("/api/public/hooks/twilio-voice")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const supabase = createClient(
          process.env.SUPABASE_URL ?? import.meta.env.VITE_SUPABASE_URL!,
          process.env.SUPABASE_SERVICE_ROLE_KEY!,
          { auth: { autoRefreshToken: false, persistSession: false } },
        );

        const body = await parseBody(request);
        const callSid = body.CallSid || body.call_sid;
        if (!callSid) {
          return Response.json({ ok: false, error: "Missing CallSid" }, { status: 400 });
        }

        const status = mapStatus(body.CallStatus || body.call_status || "ringing");
        const from = body.From || body.from || "";
        const to = body.To || body.to || "+27319444635";
        const callerName = body.CallerName || body.caller_name || from || "Unknown caller";
        const duration = body.CallDuration ? parseInt(body.CallDuration, 10) : null;
        const recording = body.RecordingUrl || body.recording_url || null;

        // Upsert by call_sid: first event creates row, later events update lifecycle.
        const { data: existing } = await supabase
          .from("call_logs")
          .select("id, response_status")
          .eq("call_sid", callSid)
          .maybeSingle();

        if (existing) {
          const updates: Record<string, unknown> = {
            call_status: status,
            ...(duration !== null && { duration_seconds: duration }),
            ...(recording && { recording_url: recording }),
            ...(["answered", "missed", "dropped"].includes(status) && {
              ended_at: new Date().toISOString(),
            }),
            ...(status === "missed" && { response_status: "no_response" }),
            ...(status === "answered" && existing.response_status === "pending" && {
              response_status: "in_progress",
            }),
          };
          await supabase.from("call_logs").update(updates).eq("call_sid", callSid);
        } else {
          await supabase.from("call_logs").insert({
            call_sid: callSid,
            caller_name: callerName,
            caller_number: from,
            to_number: to,
            direction: (body.Direction || "inbound").toLowerCase().includes("out") ? "outbound" : "inbound",
            call_status: status,
            response_status: status === "missed" ? "no_response" : "pending",
            duration_seconds: duration,
            recording_url: recording,
            call_datetime: new Date().toISOString(),
          });
        }

        // Return empty TwiML so Twilio doesn't speak anything (real-call mode).
        return new Response('<?xml version="1.0" encoding="UTF-8"?><Response/>', {
          status: 200,
          headers: { "Content-Type": "text/xml" },
        });
      },
    },
  },
});
