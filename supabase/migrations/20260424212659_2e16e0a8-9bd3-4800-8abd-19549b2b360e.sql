
-- Create updated_at helper if missing
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DO $$ BEGIN
  CREATE TYPE public.generic_status AS ENUM ('draft','active','in_progress','on_hold','completed','cancelled');
EXCEPTION WHEN duplicate_object THEN null; END $$;

CREATE TABLE public.objectives (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL, description TEXT, owner TEXT, department TEXT,
  target_date DATE, progress INT NOT NULL DEFAULT 0 CHECK (progress >= 0 AND progress <= 100),
  status public.generic_status NOT NULL DEFAULT 'active',
  created_by UUID, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.meetings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL, agenda TEXT, meeting_at TIMESTAMPTZ NOT NULL,
  location TEXT, organizer TEXT, attendees TEXT[] DEFAULT '{}', minutes TEXT,
  status public.generic_status NOT NULL DEFAULT 'active',
  created_by UUID, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.training (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee TEXT NOT NULL, course TEXT NOT NULL, provider TEXT,
  training_date DATE, expires_on DATE,
  status public.generic_status NOT NULL DEFAULT 'active',
  certificate_url TEXT, notes TEXT,
  created_by UUID, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  claimant TEXT NOT NULL, claim_type TEXT NOT NULL, amount NUMERIC(12,2),
  description TEXT, status TEXT NOT NULL DEFAULT 'submitted',
  submitted_on DATE NOT NULL DEFAULT CURRENT_DATE, approved_on DATE, approver TEXT,
  created_by UUID, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.credentials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  system_name TEXT NOT NULL, username TEXT, owner TEXT, category TEXT,
  last_rotated DATE, notes TEXT,
  created_by UUID, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.ict_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_tag TEXT NOT NULL UNIQUE, asset_type TEXT NOT NULL, model TEXT, serial_number TEXT,
  assigned_to TEXT, status TEXT NOT NULL DEFAULT 'in_use',
  purchase_date DATE, warranty_expires DATE, notes TEXT,
  created_by UUID, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.employees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL, email TEXT, job_title TEXT, department TEXT,
  manager TEXT, start_date DATE, status TEXT NOT NULL DEFAULT 'active', phone TEXT,
  created_by UUID, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.budget_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category TEXT NOT NULL, description TEXT, department TEXT,
  period TEXT NOT NULL, allocated NUMERIC(14,2) NOT NULL DEFAULT 0, spent NUMERIC(14,2) NOT NULL DEFAULT 0,
  created_by UUID, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.flagships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL, description TEXT, owner TEXT,
  progress INT NOT NULL DEFAULT 0 CHECK (progress >= 0 AND progress <= 100),
  status public.generic_status NOT NULL DEFAULT 'active',
  next_milestone TEXT, due_date DATE,
  created_by UUID, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.registers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  register_name TEXT NOT NULL, entry_title TEXT NOT NULL, description TEXT,
  reference_no TEXT, entry_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_by UUID, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['objectives','meetings','training','claims','credentials','ict_assets','employees','budget_items','flagships','registers']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY "auth_read_%s" ON public.%I FOR SELECT TO authenticated USING (true)', t, t);
    EXECUTE format('CREATE POLICY "auth_insert_%s" ON public.%I FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL)', t, t);
    EXECUTE format('CREATE POLICY "owner_or_admin_update_%s" ON public.%I FOR UPDATE TO authenticated USING (created_by = auth.uid() OR public.has_role(auth.uid(),''admin''))', t, t);
    EXECUTE format('CREATE POLICY "admin_delete_%s" ON public.%I FOR DELETE TO authenticated USING (public.has_role(auth.uid(),''admin''))', t, t);
    EXECUTE format('CREATE TRIGGER set_updated_at_%s BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column()', t, t);
    BEGIN
      EXECUTE format('CREATE TRIGGER audit_%s AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.log_audit()', t, t);
    EXCEPTION WHEN undefined_function THEN NULL; END;
  END LOOP;
END $$;
