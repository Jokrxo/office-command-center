
-- ENUMS
CREATE TYPE ticket_status AS ENUM ('new', 'in_progress', 'pending', 'resolved', 'closed');
CREATE TYPE ticket_category AS ENUM ('product', 'service', 'general', 'billing', 'technical');

-- TICKETS
CREATE SEQUENCE IF NOT EXISTS tickets_number_seq START 1000;

CREATE TABLE public.tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_number INTEGER NOT NULL UNIQUE DEFAULT nextval('tickets_number_seq'),
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_phone TEXT,
  subject TEXT NOT NULL,
  description TEXT NOT NULL,
  category ticket_category NOT NULL DEFAULT 'general',
  priority priority_level NOT NULL DEFAULT 'medium',
  status ticket_status NOT NULL DEFAULT 'new',
  assigned_to UUID,
  assigned_to_email TEXT,
  status_changed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  sla_due_at TIMESTAMPTZ,
  escalated BOOLEAN NOT NULL DEFAULT false,
  escalated_at TIMESTAMPTZ,
  resolved_at TIMESTAMPTZ,
  resolution_summary TEXT,
  access_token UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  source TEXT NOT NULL DEFAULT 'web',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_tickets_status ON public.tickets(status);
CREATE INDEX idx_tickets_assigned ON public.tickets(assigned_to);
CREATE INDEX idx_tickets_email ON public.tickets(customer_email);
CREATE INDEX idx_tickets_sla ON public.tickets(sla_due_at) WHERE status NOT IN ('resolved','closed');

ALTER TABLE public.tickets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "anyone can submit ticket" ON public.tickets FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "staff read tickets" ON public.tickets FOR SELECT TO authenticated USING (true);
CREATE POLICY "staff update tickets" ON public.tickets FOR UPDATE TO authenticated USING (true);
CREATE POLICY "admin delete tickets" ON public.tickets FOR DELETE TO authenticated USING (has_role(auth.uid(),'admin'));
-- Public token-based read happens through a SECURITY DEFINER RPC (below).

CREATE TRIGGER trg_tickets_updated BEFORE UPDATE ON public.tickets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_tickets_audit AFTER INSERT OR UPDATE OR DELETE ON public.tickets
  FOR EACH ROW EXECUTE FUNCTION public.log_audit();

-- TICKET COMMENTS
CREATE TABLE public.ticket_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  author_id UUID,
  author_name TEXT,
  author_email TEXT,
  body TEXT NOT NULL,
  is_internal BOOLEAN NOT NULL DEFAULT false,
  is_customer BOOLEAN NOT NULL DEFAULT false,
  is_ai_suggested BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_tcomments_ticket ON public.ticket_comments(ticket_id);
ALTER TABLE public.ticket_comments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "staff read comments" ON public.ticket_comments FOR SELECT TO authenticated USING (true);
CREATE POLICY "staff write comments" ON public.ticket_comments FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "anon customer comment" ON public.ticket_comments FOR INSERT TO anon WITH CHECK (is_customer = true AND is_internal = false);

-- STATUS CONFIG
CREATE TABLE public.ticket_status_config (
  status ticket_status PRIMARY KEY,
  timeframe_hours INTEGER NOT NULL,
  next_status ticket_status,
  description TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.ticket_status_config ENABLE ROW LEVEL SECURITY;
CREATE POLICY "all read sla config" ON public.ticket_status_config FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "admin write sla config" ON public.ticket_status_config FOR ALL TO authenticated
  USING (has_role(auth.uid(),'admin')) WITH CHECK (has_role(auth.uid(),'admin'));

INSERT INTO public.ticket_status_config (status, timeframe_hours, next_status, description) VALUES
  ('new', 24, 'in_progress', 'Newly received, awaiting triage'),
  ('in_progress', 48, 'pending', 'Being actively worked on'),
  ('pending', 72, 'resolved', 'Awaiting input or third-party action'),
  ('resolved', 168, 'closed', 'Resolved — auto-closes after 7 days'),
  ('closed', 0, NULL, 'Closed');

-- FEEDBACK
CREATE TABLE public.feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  customer_email TEXT NOT NULL,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  resolution_quality TEXT,
  suggestions TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_feedback_ticket ON public.feedback(ticket_id);
ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;
CREATE POLICY "anyone submit feedback" ON public.feedback FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "staff read feedback" ON public.feedback FOR SELECT TO authenticated USING (true);
CREATE TRIGGER trg_feedback_audit AFTER INSERT OR UPDATE OR DELETE ON public.feedback
  FOR EACH ROW EXECUTE FUNCTION public.log_audit();

-- FAQ
CREATE TABLE public.faq (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  category TEXT,
  source_ticket_id UUID REFERENCES public.tickets(id) ON DELETE SET NULL,
  published BOOLEAN NOT NULL DEFAULT false,
  ai_generated BOOLEAN NOT NULL DEFAULT false,
  view_count INTEGER NOT NULL DEFAULT 0,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_faq_pub ON public.faq(published);
ALTER TABLE public.faq ENABLE ROW LEVEL SECURITY;
CREATE POLICY "anyone read published faq" ON public.faq FOR SELECT TO anon, authenticated USING (published = true OR auth.uid() IS NOT NULL);
CREATE POLICY "staff insert faq" ON public.faq FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "staff update faq" ON public.faq FOR UPDATE TO authenticated USING (true);
CREATE POLICY "admin delete faq" ON public.faq FOR DELETE TO authenticated USING (has_role(auth.uid(),'admin'));
CREATE TRIGGER trg_faq_updated BEFORE UPDATE ON public.faq
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- CHATBOT
CREATE TABLE public.chatbot_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('user','assistant')),
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_chatbot_session ON public.chatbot_conversations(session_id, created_at);
ALTER TABLE public.chatbot_conversations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "anyone chat" ON public.chatbot_conversations FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "anyone read own session" ON public.chatbot_conversations FOR SELECT TO anon, authenticated USING (true);

-- HELPER FUNCTION: compute SLA due time when status changes
CREATE OR REPLACE FUNCTION public.set_ticket_sla()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _hours INTEGER;
BEGIN
  IF TG_OP = 'INSERT' OR NEW.status IS DISTINCT FROM OLD.status THEN
    SELECT timeframe_hours INTO _hours FROM ticket_status_config WHERE status = NEW.status;
    NEW.status_changed_at := now();
    IF _hours IS NOT NULL AND _hours > 0 THEN
      NEW.sla_due_at := now() + make_interval(hours => _hours);
    ELSE
      NEW.sla_due_at := NULL;
    END IF;
    NEW.escalated := false;
    NEW.escalated_at := NULL;
    IF NEW.status = 'resolved' AND NEW.resolved_at IS NULL THEN
      NEW.resolved_at := now();
    END IF;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER trg_ticket_sla BEFORE INSERT OR UPDATE ON public.tickets
  FOR EACH ROW EXECUTE FUNCTION public.set_ticket_sla();

-- PUBLIC RPC: fetch ticket by access token (for customer magic link view)
CREATE OR REPLACE FUNCTION public.get_ticket_by_token(_token UUID)
RETURNS TABLE (
  id UUID, ticket_number INTEGER, customer_name TEXT, customer_email TEXT,
  subject TEXT, description TEXT, category ticket_category, priority priority_level,
  status ticket_status, resolution_summary TEXT, created_at TIMESTAMPTZ,
  resolved_at TIMESTAMPTZ
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT id, ticket_number, customer_name, customer_email, subject, description,
         category, priority, status, resolution_summary, created_at, resolved_at
  FROM tickets WHERE access_token = _token LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.get_ticket_comments_by_token(_token UUID)
RETURNS TABLE (id UUID, body TEXT, author_name TEXT, is_customer BOOLEAN, created_at TIMESTAMPTZ)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT c.id, c.body, c.author_name, c.is_customer, c.created_at
  FROM ticket_comments c
  JOIN tickets t ON t.id = c.ticket_id
  WHERE t.access_token = _token AND c.is_internal = false
  ORDER BY c.created_at ASC;
$$;

GRANT EXECUTE ON FUNCTION public.get_ticket_by_token(UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_ticket_comments_by_token(UUID) TO anon, authenticated;
