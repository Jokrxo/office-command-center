
-- ============ ROLES ============
CREATE TYPE public.app_role AS ENUM ('admin', 'manager', 'staff');

CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, role)
);

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role) $$;

-- Auto-create profile + default staff role on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (NEW.id, NEW.email, COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email));
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'staff');
  RETURN NEW;
END $$;

CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============ QUERIES (client query/ticket system) ============
CREATE TYPE public.query_status AS ENUM ('new', 'in_progress', 'waiting_on_client', 'resolved', 'closed');
CREATE TYPE public.priority_level AS ENUM ('low', 'medium', 'high', 'critical');

CREATE TABLE public.queries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  query_number SERIAL UNIQUE NOT NULL,
  client_name TEXT NOT NULL,
  client_contact TEXT,
  category TEXT NOT NULL,
  priority priority_level NOT NULL DEFAULT 'medium',
  status query_status NOT NULL DEFAULT 'new',
  assigned_to UUID REFERENCES auth.users(id),
  description TEXT NOT NULL,
  internal_notes TEXT,
  escalated BOOLEAN NOT NULL DEFAULT false,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at TIMESTAMPTZ
);

CREATE TABLE public.query_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  query_id UUID NOT NULL REFERENCES public.queries(id) ON DELETE CASCADE,
  author_id UUID REFERENCES auth.users(id),
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============ ACTIONS (task management) ============
CREATE TYPE public.action_status AS ENUM ('not_started', 'in_progress', 'complete', 'on_hold');

CREATE TABLE public.actions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  department TEXT,
  area TEXT,
  objective TEXT,
  responsibility TEXT,
  activity TEXT NOT NULL,
  risk_rating priority_level DEFAULT 'medium',
  status action_status NOT NULL DEFAULT 'not_started',
  due_date DATE,
  completion_date DATE,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============ CALL LOG ============
CREATE TABLE public.call_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  call_datetime TIMESTAMPTZ NOT NULL DEFAULT now(),
  caller_name TEXT NOT NULL,
  caller_number TEXT,
  message TEXT,
  looking_for TEXT,
  response_status TEXT NOT NULL DEFAULT 'pending',
  remarks TEXT,
  logged_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============ PERFORMANCE ============
CREATE TABLE public.performance_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_name TEXT NOT NULL,
  period TEXT NOT NULL, -- e.g. '2025-10'
  metric_name TEXT NOT NULL,
  target NUMERIC NOT NULL DEFAULT 0,
  actual NUMERIC NOT NULL DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============ AUDIT LOG ============
CREATE TABLE public.audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID,
  user_email TEXT,
  module TEXT NOT NULL,
  record_id TEXT,
  action TEXT NOT NULL, -- create | update | delete
  old_value JSONB,
  new_value JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_module ON public.audit_log(module);
CREATE INDEX idx_audit_user ON public.audit_log(user_id);
CREATE INDEX idx_audit_created ON public.audit_log(created_at DESC);

-- Universal audit trigger
CREATE OR REPLACE FUNCTION public.log_audit()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _user_id UUID := auth.uid();
  _email TEXT;
  _record_id TEXT;
BEGIN
  SELECT email INTO _email FROM auth.users WHERE id = _user_id;
  IF TG_OP = 'DELETE' THEN _record_id := OLD.id::TEXT; ELSE _record_id := NEW.id::TEXT; END IF;
  INSERT INTO public.audit_log (user_id, user_email, module, record_id, action, old_value, new_value)
  VALUES (
    _user_id, _email, TG_TABLE_NAME, _record_id, LOWER(TG_OP),
    CASE WHEN TG_OP IN ('UPDATE','DELETE') THEN to_jsonb(OLD) ELSE NULL END,
    CASE WHEN TG_OP IN ('UPDATE','INSERT') THEN to_jsonb(NEW) ELSE NULL END
  );
  IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END $$;

CREATE TRIGGER audit_queries AFTER INSERT OR UPDATE OR DELETE ON public.queries
  FOR EACH ROW EXECUTE FUNCTION public.log_audit();
CREATE TRIGGER audit_actions AFTER INSERT OR UPDATE OR DELETE ON public.actions
  FOR EACH ROW EXECUTE FUNCTION public.log_audit();
CREATE TRIGGER audit_call_logs AFTER INSERT OR UPDATE OR DELETE ON public.call_logs
  FOR EACH ROW EXECUTE FUNCTION public.log_audit();
CREATE TRIGGER audit_performance AFTER INSERT OR UPDATE OR DELETE ON public.performance_entries
  FOR EACH ROW EXECUTE FUNCTION public.log_audit();

-- updated_at triggers
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;

CREATE TRIGGER queries_updated BEFORE UPDATE ON public.queries FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER actions_updated BEFORE UPDATE ON public.actions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER call_logs_updated BEFORE UPDATE ON public.call_logs FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============ RLS ============
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.queries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.query_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.call_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.performance_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;

-- Profiles: anyone authed can view; users update own
CREATE POLICY "view profiles" ON public.profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "update own profile" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id);

-- Roles: anyone authed can view; only admins can modify
CREATE POLICY "view roles" ON public.user_roles FOR SELECT TO authenticated USING (true);
CREATE POLICY "admins manage roles" ON public.user_roles FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Business data: all authenticated users can read/write
CREATE POLICY "auth read queries" ON public.queries FOR SELECT TO authenticated USING (true);
CREATE POLICY "auth write queries" ON public.queries FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "auth update queries" ON public.queries FOR UPDATE TO authenticated USING (true);
CREATE POLICY "auth delete queries" ON public.queries FOR DELETE TO authenticated USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'manager'));

CREATE POLICY "auth read qcomments" ON public.query_comments FOR SELECT TO authenticated USING (true);
CREATE POLICY "auth write qcomments" ON public.query_comments FOR INSERT TO authenticated WITH CHECK (auth.uid() = author_id);

CREATE POLICY "auth read actions" ON public.actions FOR SELECT TO authenticated USING (true);
CREATE POLICY "auth write actions" ON public.actions FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "auth update actions" ON public.actions FOR UPDATE TO authenticated USING (true);
CREATE POLICY "auth delete actions" ON public.actions FOR DELETE TO authenticated USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'manager'));

CREATE POLICY "auth read calls" ON public.call_logs FOR SELECT TO authenticated USING (true);
CREATE POLICY "auth write calls" ON public.call_logs FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "auth update calls" ON public.call_logs FOR UPDATE TO authenticated USING (true);
CREATE POLICY "auth delete calls" ON public.call_logs FOR DELETE TO authenticated USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'manager'));

CREATE POLICY "auth read perf" ON public.performance_entries FOR SELECT TO authenticated USING (true);
CREATE POLICY "auth write perf" ON public.performance_entries FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "auth update perf" ON public.performance_entries FOR UPDATE TO authenticated USING (true);

-- Audit log: read-only to authenticated; never editable via API (no insert/update/delete policies)
CREATE POLICY "auth read audit" ON public.audit_log FOR SELECT TO authenticated USING (true);
