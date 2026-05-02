/* Public FAQ page */
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Building2, Search, BookOpen } from "lucide-react";

export const Route = createFileRoute("/faq")({
  component: FaqPage,
  head: () => ({ meta: [
    { title: "Frequently Asked Questions — Stella Lumen Support" },
    { name: "description", content: "Find quick answers to common questions about our products and services." },
  ]}),
});

interface Faq { id: string; question: string; answer: string; category: string | null }

function FaqPage() {
  const [items, setItems] = useState<Faq[]>([]);
  const [search, setSearch] = useState("");

  useEffect(() => {
    void supabase.from("faq").select("id,question,answer,category").eq("published", true)
      .order("created_at", { ascending: false })
      .then(({ data }) => setItems((data as Faq[] | null) ?? []));
  }, []);

  const filtered = items.filter((f) =>
    !search || f.question.toLowerCase().includes(search.toLowerCase()) || f.answer.toLowerCase().includes(search.toLowerCase())
  );
  const categories = Array.from(new Set(filtered.map((f) => f.category || "General")));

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
          <div className="flex gap-2">
            <Link to="/chat"><Button variant="ghost" size="sm">AI Chat</Button></Link>
            <Link to="/"><Button variant="outline" size="sm">Submit Ticket</Button></Link>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
        <div className="text-center mb-8">
          <BookOpen className="h-10 w-10 text-primary mx-auto mb-3" />
          <h1 className="text-3xl font-bold tracking-tight mb-2">Knowledge Base</h1>
          <p className="text-muted-foreground">Search answers to common questions.</p>
        </div>

        <div className="relative mb-8 max-w-xl mx-auto">
          <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-10 h-11" placeholder="Search FAQs…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>

        {filtered.length === 0 ? (
          <Card className="p-10 text-center text-muted-foreground">
            <BookOpen className="h-10 w-10 mx-auto mb-3 opacity-40" />
            <p className="mb-3">No FAQs found{search ? ` for "${search}"` : " yet"}.</p>
            <Link to="/chat"><Button variant="outline" size="sm">Try the AI Assistant</Button></Link>
          </Card>
        ) : (
          <div className="space-y-6">
            {categories.map((cat) => (
              <div key={cat}>
                <h2 className="text-xs uppercase tracking-wider text-muted-foreground font-semibold mb-2 px-1">{cat}</h2>
                <Card className="p-2 sm:p-4">
                  <Accordion type="single" collapsible>
                    {filtered.filter((f) => (f.category || "General") === cat).map((f) => (
                      <AccordionItem key={f.id} value={f.id}>
                        <AccordionTrigger className="text-left text-sm font-medium hover:no-underline">{f.question}</AccordionTrigger>
                        <AccordionContent className="text-sm text-muted-foreground whitespace-pre-wrap">{f.answer}</AccordionContent>
                      </AccordionItem>
                    ))}
                  </Accordion>
                </Card>
              </div>
            ))}
          </div>
        )}

        <div className="mt-10 text-center">
          <p className="text-sm text-muted-foreground mb-3">Didn't find what you needed?</p>
          <Link to="/"><Button>Submit a Support Ticket</Button></Link>
        </div>
      </main>
    </div>
  );
}
