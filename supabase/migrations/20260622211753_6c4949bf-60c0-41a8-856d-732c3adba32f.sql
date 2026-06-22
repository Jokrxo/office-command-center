
-- Travel claims
CREATE TABLE public.travel_claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  claim_date DATE NOT NULL DEFAULT CURRENT_DATE,
  staff_member TEXT NOT NULL,
  description TEXT,
  origin TEXT NOT NULL,
  destination TEXT NOT NULL,
  distance_km NUMERIC(10,2) DEFAULT 0,
  rate_per_km NUMERIC(10,2) NOT NULL DEFAULT 3.50,
  amount NUMERIC(12,2) GENERATED ALWAYS AS (COALESCE(distance_km,0) * COALESCE(rate_per_km,0)) STORED,
  authorised BOOLEAN NOT NULL DEFAULT false,
  paid BOOLEAN NOT NULL DEFAULT false,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.travel_claims TO authenticated;
GRANT ALL ON public.travel_claims TO service_role;
ALTER TABLE public.travel_claims ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated can read travel_claims" ON public.travel_claims FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated can insert travel_claims" ON public.travel_claims FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated can update travel_claims" ON public.travel_claims FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated can delete travel_claims" ON public.travel_claims FOR DELETE TO authenticated USING (true);
CREATE TRIGGER travel_claims_updated_at BEFORE UPDATE ON public.travel_claims FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Timesheets
CREATE TABLE public.timesheets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_date DATE NOT NULL DEFAULT CURRENT_DATE,
  staff_member TEXT NOT NULL,
  client_product TEXT,
  area_project TEXT,
  objective TEXT,
  activity TEXT NOT NULL,
  clock_in TIMESTAMPTZ,
  clock_out TIMESTAMPTZ,
  total_hours NUMERIC(6,2) GENERATED ALWAYS AS (
    CASE WHEN clock_in IS NOT NULL AND clock_out IS NOT NULL
      THEN ROUND(EXTRACT(EPOCH FROM (clock_out - clock_in))::numeric / 3600.0, 2)
      ELSE 0 END
  ) STORED,
  status TEXT NOT NULL DEFAULT 'in_progress',
  comments TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.timesheets TO authenticated;
GRANT ALL ON public.timesheets TO service_role;
ALTER TABLE public.timesheets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated can read timesheets" ON public.timesheets FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated can insert timesheets" ON public.timesheets FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated can update timesheets" ON public.timesheets FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated can delete timesheets" ON public.timesheets FOR DELETE TO authenticated USING (true);
CREATE TRIGGER timesheets_updated_at BEFORE UPDATE ON public.timesheets FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
