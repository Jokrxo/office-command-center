
-- Add WhatsApp number to profiles for staff registration
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS whatsapp_number TEXT;

-- Public-safe RPC: get the assigned agent contact for a ticket via its access token
CREATE OR REPLACE FUNCTION public.get_ticket_agent_contact(_token uuid)
RETURNS TABLE(full_name text, email text, whatsapp_number text)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.full_name, p.email, p.whatsapp_number
  FROM public.tickets t
  JOIN public.profiles p ON lower(p.email) = lower(t.assigned_to_email)
  WHERE t.access_token = _token
    AND t.assigned_to_email IS NOT NULL
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.get_ticket_agent_contact(uuid) TO anon, authenticated;
