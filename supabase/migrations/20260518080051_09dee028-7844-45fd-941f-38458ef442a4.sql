
ALTER TABLE public.call_logs
  ADD COLUMN IF NOT EXISTS call_sid TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS direction TEXT NOT NULL DEFAULT 'inbound',
  ADD COLUMN IF NOT EXISTS call_status TEXT NOT NULL DEFAULT 'ringing',
  ADD COLUMN IF NOT EXISTS duration_seconds INTEGER,
  ADD COLUMN IF NOT EXISTS recording_url TEXT,
  ADD COLUMN IF NOT EXISTS to_number TEXT,
  ADD COLUMN IF NOT EXISTS ended_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS answered_by TEXT;

CREATE INDEX IF NOT EXISTS call_logs_call_sid_idx ON public.call_logs(call_sid);
CREATE INDEX IF NOT EXISTS call_logs_call_status_idx ON public.call_logs(call_status);

-- Allow the public webhook (anon) to insert call events from the phone provider.
DROP POLICY IF EXISTS "public insert call events" ON public.call_logs;
CREATE POLICY "public insert call events"
  ON public.call_logs FOR INSERT TO anon
  WITH CHECK (true);

-- Allow the public webhook to update lifecycle (status, duration, ended_at) by call_sid.
DROP POLICY IF EXISTS "public update call by sid" ON public.call_logs;
CREATE POLICY "public update call by sid"
  ON public.call_logs FOR UPDATE TO anon
  USING (call_sid IS NOT NULL);

-- Realtime so the Call Log page lights up instantly when a call hits.
ALTER PUBLICATION supabase_realtime ADD TABLE public.call_logs;
