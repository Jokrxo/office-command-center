/* Public landing page — submit a ticket, browse FAQ, chat with bot */
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { CheckCircle2, MessageSquare, BookOpen, Bot, ArrowRight, Building2 } from "lucide-react";

export const Route = createFileRoute("/")({
  component: HomePage,
  head: () => ({ meta: [
    { title: "Support Center — Submit a Ticket" },
    { name: "description", content: "Get help fast. Submit a support ticket, browse FAQs, or chat with our assistant." },
  ]}),
});

function HomePage() {
  const [submitted, setSubmitted] = useState<{ number: number; token: string } | null>(null);
  const [form, setForm] = useState({
    customer_name: "", customer_email: "", customer_phone: "",
    subject: "", description: "", category: "general", priority: "medium",
  });
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.customer_name || !form.customer_email || !form.subject || !form.description) {
      toast.error("Please fill in all required fields"); return;
    }
    setBusy(true);
    const { data, error } = await supabase.from("tickets").insert({
      ...form,
      category: form.category as "general",
      priority: form.priority as "medium",
    }).select("ticket_number, access_token").single();
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    setSubmitted({ number: (data as { ticket_number: number }).ticket_number, token: (data as { access_token: string }).access_token });
    setForm({ customer_name: "", customer_email: "", customer_phone: "", subject: "", description: "", category: "general", priority: "medium" });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-muted/30 to-accent/20">
      <header className="border-b border-border bg-card/60 backdrop-blur sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-gradient-to-br from-primary-glow to-primary flex items-center justify-center shadow-md">
              <Building2 className="h-4 w-4 text-white" />
            </div>
            <div>
              <div className="text-sm font-semibold tracking-tight">Stella Lumen</div>
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Support Center</div>
            </div>
          </Link>
          <nav className="flex items-center gap-2 sm:gap-4">
            <Link to="/faq" className="text-sm text-muted-foreground hover:text-foreground">FAQ</Link>
            <Link to="/chat" className="text-sm text-muted-foreground hover:text-foreground">AI Chat</Link>
            <Link to="/auth"><Button variant="outline" size="sm">Staff Login</Button></Link>
          </nav>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10 lg:py-16">
        <section className="text-center mb-10 lg:mb-14">
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight">How can we help?</h1>
          <p className="mt-4 text-muted-foreground text-base sm:text-lg max-w-2xl mx-auto">
            Submit a ticket, search our knowledge base, or chat with our AI assistant — we'll get back to you fast.
          </p>
          <div className="mt-6 flex flex-wrap gap-3 justify-center">
            <Link to="/faq"><Button variant="outline"><BookOpen className="h-4 w-4 mr-2" />Browse FAQs</Button></Link>
            <Link to="/chat"><Button variant="outline"><Bot className="h-4 w-4 mr-2" />Ask the AI</Button></Link>
          </div>
        </section>

        <div className="grid lg:grid-cols-5 gap-8">
          <Card className="lg:col-span-3 p-6 sm:p-8">
            {submitted ? (
              <div className="text-center py-10">
                <CheckCircle2 className="h-14 w-14 text-success mx-auto mb-4" />
                <h2 className="text-2xl font-semibold mb-2">Ticket received!</h2>
                <p className="text-muted-foreground mb-2">Your ticket reference is</p>
                <div className="text-3xl font-mono font-bold text-primary mb-6">
                  T-{String(submitted.number).padStart(4, "0")}
                </div>
                <p className="text-sm text-muted-foreground mb-6">
                  We've created a private link so you can follow updates without an account.
                </p>
                <Link to="/ticket/$token" params={{ token: submitted.token }}>
                  <Button>View my ticket <ArrowRight className="h-4 w-4 ml-2" /></Button>
                </Link>
                <button onClick={() => setSubmitted(null)} className="block mx-auto mt-4 text-xs text-muted-foreground hover:text-foreground underline">
                  Submit another ticket
                </button>
              </div>
            ) : (
              <form onSubmit={submit} className="space-y-4">
                <div>
                  <h2 className="text-xl font-semibold mb-1 flex items-center gap-2">
                    <MessageSquare className="h-5 w-5 text-primary" /> Submit a Ticket
                  </h2>
                  <p className="text-sm text-muted-foreground">We typically respond within 24 hours.</p>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Your name *</Label>
                    <Input value={form.customer_name} onChange={(e) => setForm({ ...form, customer_name: e.target.value })} required />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Email *</Label>
                    <Input type="email" value={form.customer_email} onChange={(e) => setForm({ ...form, customer_email: e.target.value })} required />
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Phone</Label>
                    <Input value={form.customer_phone} onChange={(e) => setForm({ ...form, customer_phone: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Category</Label>
                    <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="general">General</SelectItem>
                        <SelectItem value="product">Product</SelectItem>
                        <SelectItem value="service">Service</SelectItem>
                        <SelectItem value="billing">Billing</SelectItem>
                        <SelectItem value="technical">Technical</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Subject *</Label>
                  <Input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} required />
                </div>
                <div className="space-y-1.5">
                  <Label>Describe your issue *</Label>
                  <Textarea rows={5} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required />
                </div>
                <div className="space-y-1.5">
                  <Label>Priority</Label>
                  <Select value={form.priority} onValueChange={(v) => setForm({ ...form, priority: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                      <SelectItem value="critical">Critical</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button type="submit" className="w-full" disabled={busy}>
                  {busy ? "Submitting…" : "Submit Ticket"}
                </Button>
              </form>
            )}
          </Card>

          <div className="lg:col-span-2 space-y-4">
            <Link to="/faq" className="block">
              <Card className="p-5 hover:shadow-md transition-shadow cursor-pointer">
                <BookOpen className="h-7 w-7 text-primary mb-3" />
                <h3 className="font-semibold mb-1">Knowledge Base</h3>
                <p className="text-sm text-muted-foreground">Browse answers to common questions.</p>
              </Card>
            </Link>
            <Link to="/chat" className="block">
              <Card className="p-5 hover:shadow-md transition-shadow cursor-pointer">
                <Bot className="h-7 w-7 text-primary mb-3" />
                <h3 className="font-semibold mb-1">AI Assistant</h3>
                <p className="text-sm text-muted-foreground">Get instant answers from our AI chatbot.</p>
              </Card>
            </Link>
            <Card className="p-5 bg-primary/5 border-primary/20">
              <h3 className="font-semibold mb-2">Already have a ticket?</h3>
              <p className="text-sm text-muted-foreground mb-3">Use the private link from your confirmation email to track progress.</p>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
