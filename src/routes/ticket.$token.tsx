/* Customer ticket view via magic link */
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Building2, ArrowLeft, Send, Star, Mail, MessageCircle } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";

export const Route = createFileRoute("/ticket/$token")({
  component: TicketViewPage,
});

interface PublicTicket {
  id: string; ticket_number: number; customer_name: string; customer_email: string;
  subject: string; description: string; category: string; priority: string;
  status: string; resolution_summary: string | null;
  created_at: string; resolved_at: string | null;
}
interface PublicComment { id: string; body: string; author_name: string | null; is_customer: boolean; created_at: string }
interface AgentContact { full_name: string | null; email: string; whatsapp_number: string | null }

const STATUS_LABELS: Record<string, string> = {
  new: "New", in_progress: "In Progress", pending: "Pending", resolved: "Resolved", closed: "Closed",
};
const STATUS_COLORS: Record<string, string> = {
  new: "bg-primary/15 text-primary",
  in_progress: "bg-chart-2/15 text-chart-2",
  pending: "bg-warning/20 text-warning-foreground",
  resolved: "bg-success/15 text-success",
  closed: "bg-muted text-muted-foreground",
};

function TicketViewPage() {
  const { token } = Route.useParams();
  const [ticket, setTicket] = useState<PublicTicket | null>(null);
  const [comments, setComments] = useState<PublicComment[]>([]);
  const [agent, setAgent] = useState<AgentContact | null>(null);
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(true);
  const [showFeedback, setShowFeedback] = useState(false);

  useEffect(() => { void load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [token]);
  async function load() {
    setLoading(true);
    const { data: t } = await supabase.rpc("get_ticket_by_token", { _token: token });
    const { data: c } = await supabase.rpc("get_ticket_comments_by_token", { _token: token });
    const { data: a } = await supabase.rpc("get_ticket_agent_contact", { _token: token });
    setTicket((t as PublicTicket[] | null)?.[0] ?? null);
    setComments((c as PublicComment[] | null) ?? []);
    setAgent((a as AgentContact[] | null)?.[0] ?? null);
    setLoading(false);
  }

  const reply = async () => {
    if (!body.trim() || !ticket) return;
    const { error } = await supabase.from("ticket_comments").insert({
      ticket_id: ticket.id, body, author_name: ticket.customer_name,
      author_email: ticket.customer_email, is_customer: true, is_internal: false,
    });
    if (error) { toast.error(error.message); return; }
    setBody(""); void load();
    toast.success("Reply sent");
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center text-muted-foreground">Loading…</div>;
  if (!ticket) return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <Card className="p-8 max-w-md text-center">
        <h2 className="text-xl font-semibold mb-2">Ticket not found</h2>
        <p className="text-sm text-muted-foreground mb-4">This link may be invalid or expired.</p>
        <Link to="/"><Button variant="outline">Back to Support Center</Button></Link>
      </Card>
    </div>
  );

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b border-border bg-card">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-primary-glow to-primary flex items-center justify-center">
              <Building2 className="h-4 w-4 text-white" />
            </div>
            <span className="font-semibold text-sm">Stella Lumen Support</span>
          </Link>
          <Link to="/"><Button variant="ghost" size="sm"><ArrowLeft className="h-4 w-4 mr-2" />Home</Button></Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-6 lg:py-10 space-y-5">
        <Card className="p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div>
              <div className="font-mono text-xs text-muted-foreground mb-1">T-{String(ticket.ticket_number).padStart(4, "0")}</div>
              <h1 className="text-xl font-semibold">{ticket.subject}</h1>
              <div className="text-xs text-muted-foreground mt-1">
                Opened {format(new Date(ticket.created_at), "MMM d, yyyy 'at' HH:mm")}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline" className="capitalize">{ticket.category}</Badge>
              <Badge variant="outline" className="capitalize">Priority: {ticket.priority}</Badge>
              <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${STATUS_COLORS[ticket.status]}`}>
                {STATUS_LABELS[ticket.status]}
              </span>
            </div>
          </div>
          <p className="text-sm whitespace-pre-wrap text-muted-foreground border-t border-border pt-4">{ticket.description}</p>
          {ticket.resolution_summary && (
            <div className="mt-4 border-t border-border pt-4">
              <div className="text-xs uppercase tracking-wider text-success font-semibold mb-1">Resolution</div>
              <p className="text-sm whitespace-pre-wrap">{ticket.resolution_summary}</p>
            </div>
          )}
        </Card>

        {agent && (
          <Card className="p-5 border-primary/20 bg-primary/[0.03]">
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-full bg-gradient-to-br from-primary-glow to-primary flex items-center justify-center text-white text-sm font-semibold shrink-0">
                {(agent.full_name ?? agent.email).slice(0, 1).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-0.5">
                  Your account manager
                </div>
                <div className="font-semibold text-sm">{agent.full_name ?? agent.email}</div>
                <div className="text-xs text-muted-foreground truncate">{agent.email}</div>
                <div className="flex flex-wrap gap-2 mt-3">
                  <a
                    href={`mailto:${agent.email}?subject=${encodeURIComponent(`Re: T-${String(ticket.ticket_number).padStart(4, "0")} – ${ticket.subject}`)}`}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:opacity-90 transition"
                  >
                    <Mail className="h-3.5 w-3.5" /> Email
                  </a>
                  {agent.whatsapp_number ? (
                    <a
                      href={`https://wa.me/${agent.whatsapp_number.replace(/\D/g, "")}?text=${encodeURIComponent(`Hi ${agent.full_name ?? ""}, I'm following up on ticket T-${String(ticket.ticket_number).padStart(4, "0")}: ${ticket.subject}`)}`}
                      target="_blank" rel="noreferrer"
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-success text-white text-xs font-medium hover:opacity-90 transition"
                    >
                      <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                    </a>
                  ) : (
                    <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-muted text-muted-foreground text-xs">
                      <MessageCircle className="h-3.5 w-3.5" /> WhatsApp not yet registered
                    </span>
                  )}
                </div>
              </div>
            </div>
          </Card>
        )}



        <Card className="p-6">
          <h2 className="text-sm font-semibold mb-4">Conversation</h2>
          <div className="space-y-3 mb-5">
            {comments.length === 0 && <div className="text-sm text-muted-foreground text-center py-6">No replies yet</div>}
            {comments.map((c) => (
              <div key={c.id} className={`rounded-lg p-3 text-sm ${c.is_customer ? "bg-primary/10 ml-8" : "bg-muted/60 mr-8"}`}>
                <div className="text-xs text-muted-foreground mb-1 flex items-center justify-between">
                  <span className="font-medium">{c.is_customer ? "You" : c.author_name || "Support Team"}</span>
                  <span>{format(new Date(c.created_at), "MMM d, HH:mm")}</span>
                </div>
                <p className="whitespace-pre-wrap">{c.body}</p>
              </div>
            ))}
          </div>
          {ticket.status !== "closed" && (
            <div className="border-t border-border pt-4">
              <Textarea rows={3} placeholder="Add a reply…" value={body} onChange={(e) => setBody(e.target.value)} />
              <div className="flex justify-end mt-2">
                <Button onClick={reply} disabled={!body.trim()}><Send className="h-4 w-4 mr-2" />Send Reply</Button>
              </div>
            </div>
          )}
        </Card>

        {(ticket.status === "resolved" || ticket.status === "closed") && (
          <Card className="p-6 bg-success/5 border-success/30">
            {showFeedback ? (
              <FeedbackForm ticket={ticket} onSubmitted={() => setShowFeedback(false)} />
            ) : (
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <h3 className="font-semibold flex items-center gap-2"><Star className="h-4 w-4 text-warning" />How did we do?</h3>
                  <p className="text-sm text-muted-foreground">Your feedback helps us improve.</p>
                </div>
                <Button onClick={() => setShowFeedback(true)}>Share Feedback</Button>
              </div>
            )}
          </Card>
        )}
      </main>
    </div>
  );
}

function FeedbackForm({ ticket, onSubmitted }: { ticket: PublicTicket; onSubmitted: () => void }) {
  const [rating, setRating] = useState(0);
  const [quality, setQuality] = useState("");
  const [suggestions, setSuggestions] = useState("");
  const submit = async () => {
    if (rating === 0) { toast.error("Please select a rating"); return; }
    const { error } = await supabase.from("feedback").insert({
      ticket_id: ticket.id, customer_email: ticket.customer_email,
      rating, resolution_quality: quality, suggestions,
    });
    if (error) { toast.error(error.message); return; }
    toast.success("Thank you for your feedback!");
    onSubmitted();
  };
  return (
    <div className="space-y-4">
      <h3 className="font-semibold">Rate your experience</h3>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} onClick={() => setRating(n)} type="button"
            className="p-1 hover:scale-110 transition-transform">
            <Star className={`h-7 w-7 ${n <= rating ? "fill-warning text-warning" : "text-muted-foreground"}`} />
          </button>
        ))}
      </div>
      <Textarea rows={2} placeholder="How was the resolution quality?" value={quality} onChange={(e) => setQuality(e.target.value)} />
      <Textarea rows={2} placeholder="Suggestions for improvement (optional)" value={suggestions} onChange={(e) => setSuggestions(e.target.value)} />
      <Button onClick={submit}>Submit Feedback</Button>
    </div>
  );
}
