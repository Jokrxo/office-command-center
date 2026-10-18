/* Public AI chatbot powered by Lovable AI + FAQ knowledge base */
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DEV_AGENT_TEAM_STAGES } from "@/lib/stellaAiGuides";
import { Building2, Send, Bot, User, PhoneCall, Code2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/chat")({
  component: ChatPage,
  head: () => ({ meta: [
    { title: "AI Support Chat — Stella Lumen" },
    { name: "description", content: "Chat with our AI assistant for instant answers." },
  ]}),
});

interface Msg { role: "user" | "assistant"; content: string }

type ChatMode = "support" | "dev" | "voice";
type DevWorkflow = "quick" | "agent_team";

const chatModes: Array<{ id: ChatMode; label: string; icon: typeof Bot; description: string }> = [
  { id: "support", label: "Support", icon: Bot, description: "Support guidance and Stella Lumen workflows" },
  { id: "dev", label: "Dev Query", icon: Code2, description: "Developer resolution and root-cause workflow" },
  { id: "voice", label: "VoIP Fallback", icon: PhoneCall, description: "Office admin unavailable fallback" },
];

function ChatPage() {
  const [messages, setMessages] = useState<Msg[]>([
    { role: "assistant", content: "Hi! I'm the Stella Lumen support assistant. Ask me anything about our workflow, tickets, calls, or system usage." },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<ChatMode>("support");
  const [devWorkflow, setDevWorkflow] = useState<DevWorkflow>("quick");
  const sessionId = useRef<string>(crypto.randomUUID());
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  const send = async () => {
    const text = input.trim();
    if (!text || busy) return;
    const next = [...messages, { role: "user" as const, content: text }];
    setMessages(next); setInput(""); setBusy(true);

    void supabase.from("chatbot_conversations").insert({ session_id: sessionId.current, role: "user", content: text });

    const { data: faqData } = await supabase.from("faq").select("question,answer").eq("published", true).limit(20);

    try {
      const remoteMode = mode === "dev" ? "dev_query" : mode === "voice" ? "voice_fallback" : "chatbot";
      const { data, error } = await supabase.functions.invoke("ai-assistant", {
        body: {
          mode: remoteMode,
          messages: next,
          faqs: faqData ?? [],
          ...(mode === "dev" && { workflow: devWorkflow }),
        },
      });
      if (error) throw error;
      const reply = (data as { reply?: string }).reply ?? "I couldn't find an answer.";
      setMessages([...next, { role: "assistant", content: reply }]);
      void supabase.from("chatbot_conversations").insert({ session_id: sessionId.current, role: "assistant", content: reply });
    } catch (e) {
      toast.error((e as Error).message || "AI is unavailable");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-muted/30 flex flex-col">
      <header className="border-b border-border bg-card">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-primary-glow to-primary flex items-center justify-center">
              <Building2 className="h-4 w-4 text-white" />
            </div>
            <span className="font-semibold text-sm">Stella Lumen Support</span>
          </Link>
          <div className="flex gap-2">
            <Link to="/faq"><Button variant="ghost" size="sm">FAQ</Button></Link>
            <Link to="/"><Button variant="outline" size="sm">Submit Ticket</Button></Link>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto w-full flex-1 flex flex-col px-4 sm:px-6 py-6">
        <Card className="flex-1 flex flex-col overflow-hidden">
          <div className="border-b border-border px-4 py-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <Bot className="h-5 w-5 text-primary" />
              <div>
                <div className="text-sm font-semibold">AI Assistant</div>
                <div className="text-xs text-muted-foreground">Answers based on our knowledge base</div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {chatModes.map(({ id, label, icon: Icon, description }) => {
                const active = mode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    title={description}
                    onClick={() => setMode(id)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-medium transition ${
                      active ? "border-primary bg-primary/10 text-primary" : "border-border bg-transparent text-muted-foreground"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
          {mode === "dev" && (
            <div className="border-b border-border px-4 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-muted-foreground">Developer workflow</span>
                <Button
                  type="button"
                  size="sm"
                  variant={devWorkflow === "quick" ? "default" : "outline"}
                  onClick={() => setDevWorkflow("quick")}
                >
                  Quick assist
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={devWorkflow === "agent_team" ? "default" : "outline"}
                  title={DEV_AGENT_TEAM_STAGES.map((stage) => stage.label).join(" → ")}
                  onClick={() => setDevWorkflow("agent_team")}
                >
                  5-stage AI team review
                </Button>
              </div>
              {devWorkflow === "agent_team" && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Planner → Architect → Security → QA Agent → Reviewer. Runs five sequential AI
                  requests; it does not inspect code, run tests, or make changes.
                </p>
              )}
            </div>
          )}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 min-h-[400px] max-h-[60vh]">
            {messages.map((m, i) => (
              <div key={i} className={`flex gap-2 ${m.role === "user" ? "flex-row-reverse" : ""}`}>
                <div className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 ${m.role === "user" ? "bg-primary text-primary-foreground" : "bg-muted"}`}>
                  {m.role === "user" ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                </div>
                <div className={`max-w-[75%] rounded-lg px-3.5 py-2 text-sm ${m.role === "user" ? "bg-primary text-primary-foreground" : "bg-muted"}`}>
                  <p className="whitespace-pre-wrap">{m.content}</p>
                </div>
              </div>
            ))}
            {busy && (
              <div className="flex gap-2">
                <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center shrink-0"><Bot className="h-4 w-4" /></div>
                <div className="bg-muted rounded-lg px-3.5 py-2 text-sm text-muted-foreground italic">Thinking…</div>
              </div>
            )}
            <div ref={endRef} />
          </div>
          <div className="border-t border-border p-3 flex gap-2">
            <Input
              placeholder={mode === "voice" ? "Describe the call issue or office admin fallback…" : mode === "dev" ? "Describe the engineering or system issue…" : "Type your question…"}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }}
              disabled={busy}
            />
            <Button onClick={send} disabled={busy || !input.trim()}><Send className="h-4 w-4" /></Button>
          </div>
        </Card>
        <p className="text-center text-xs text-muted-foreground mt-3">
          Need a human? <Link to="/" className="underline hover:text-foreground">Submit a ticket</Link>
        </p>
      </main>
    </div>
  );
}
