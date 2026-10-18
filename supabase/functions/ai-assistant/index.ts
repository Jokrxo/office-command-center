import { buildAssistantSystemPrompt, type AssistantMode } from "../../../src/lib/stellaAiGuides.ts";

// Lovable AI Gateway: handles four modes
//   { mode: "suggest_reply", ticket: {...}, context: [{question,answer}] }
//   { mode: "chatbot", messages: [...], faqs: [{question,answer}] }
//   { mode: "dev_query", messages: [...], faqs: [{question,answer}] }
//   { mode: "voice_fallback", messages: [...], faqs: [{question,answer}] }
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { mode, ticket, context, messages, faqs } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY missing");

    let systemPrompt = "";
    let userMessages: Array<{ role: string; content: string }> = [];

    const normalizedMode = (mode as AssistantMode | undefined) ?? "chatbot";

    if (mode === "suggest_reply") {
      systemPrompt = `You are a professional customer-support assistant. Draft a concise, courteous reply to the customer's ticket. Use any provided knowledge-base entries as guidance. Keep it under 150 words. Do not invent product details. Sign off as "Support Team".`;
      const kb = (context ?? []).map((c: { question: string; answer: string }, i: number) =>
        `KB ${i + 1}: Q: ${c.question}\nA: ${c.answer}`).join("\n\n") || "(no KB matches)";
      userMessages = [{
        role: "user",
        content: `Ticket #${ticket.ticket_number}\nFrom: ${ticket.customer_name}\nSubject: ${ticket.subject}\nCategory: ${ticket.category}\nPriority: ${ticket.priority}\n\nDescription:\n${ticket.description}\n\nRelevant knowledge base:\n${kb}\n\nDraft a reply:`
      }];
    } else if (normalizedMode === "chatbot" || normalizedMode === "dev_query" || normalizedMode === "voice_fallback") {
      systemPrompt = buildAssistantSystemPrompt(normalizedMode, faqs ?? []);
      userMessages = messages ?? [];
    } else {
      return new Response(JSON.stringify({ error: "Invalid mode" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const aiResp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { "Authorization": `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [{ role: "system", content: systemPrompt }, ...userMessages],
      }),
    });

    if (aiResp.status === 429) {
      return new Response(JSON.stringify({ error: "Rate limited, please retry" }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    if (aiResp.status === 402) {
      return new Response(JSON.stringify({ error: "AI credits exhausted" }), { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    if (!aiResp.ok) {
      const t = await aiResp.text();
      throw new Error(`AI gateway error: ${t}`);
    }
    const data = await aiResp.json();
    const reply = data.choices?.[0]?.message?.content ?? "";
    return new Response(JSON.stringify({ reply }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    console.error("ai-assistant error", e);
    return new Response(JSON.stringify({ error: (e as Error).message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
