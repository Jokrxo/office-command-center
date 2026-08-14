CREATE OR REPLACE FUNCTION public.claim_payment_due(_d date)
RETURNS date
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE
    WHEN EXTRACT(DAY FROM _d) <= 15
      THEN date_trunc('month', _d)::date + 14
    ELSE (date_trunc('month', _d) + interval '1 month - 1 day')::date
  END
$$;

ALTER TABLE public.claims
  ADD COLUMN IF NOT EXISTS payment_due_date date,
  ADD COLUMN IF NOT EXISTS management_approved boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS management_approved_by uuid,
  ADD COLUMN IF NOT EXISTS management_approved_at timestamptz,
  ADD COLUMN IF NOT EXISTS admin_authorised boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS admin_authorised_by uuid,
  ADD COLUMN IF NOT EXISTS admin_authorised_at timestamptz,
  ADD COLUMN IF NOT EXISTS paid_on date;

ALTER TABLE public.travel_claims
  ADD COLUMN IF NOT EXISTS payment_due_date date,
  ADD COLUMN IF NOT EXISTS management_approved boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS management_approved_by uuid,
  ADD COLUMN IF NOT EXISTS management_approved_at timestamptz,
  ADD COLUMN IF NOT EXISTS admin_authorised boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS admin_authorised_by uuid,
  ADD COLUMN IF NOT EXISTS admin_authorised_at timestamptz,
  ADD COLUMN IF NOT EXISTS paid_on date;

CREATE OR REPLACE FUNCTION public.enforce_claim_payment_rules()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
BEGIN
  NEW.payment_due_date := public.claim_payment_due(NEW.submitted_on);

  IF NEW.management_approved AND (TG_OP = 'INSERT' OR NOT OLD.management_approved) THEN
    IF uid IS NOT NULL AND NOT (public.has_role(uid, 'admin') OR public.has_role(uid, 'manager')) THEN
      RAISE EXCEPTION 'Only management may approve claims';
    END IF;
    NEW.management_approved_by := COALESCE(NEW.management_approved_by, uid);
    NEW.management_approved_at := COALESCE(NEW.management_approved_at, now());
  ELSIF NOT NEW.management_approved THEN
    NEW.management_approved_by := NULL;
    NEW.management_approved_at := NULL;
  END IF;

  IF NEW.admin_authorised AND (TG_OP = 'INSERT' OR NOT OLD.admin_authorised) THEN
    IF uid IS NOT NULL AND NOT public.has_role(uid, 'admin') THEN
      RAISE EXCEPTION 'Only the authorised office administrator may authorise claims';
    END IF;
    NEW.admin_authorised_by := COALESCE(NEW.admin_authorised_by, uid);
    NEW.admin_authorised_at := COALESCE(NEW.admin_authorised_at, now());
  ELSIF NOT NEW.admin_authorised THEN
    NEW.admin_authorised_by := NULL;
    NEW.admin_authorised_at := NULL;
  END IF;

  IF NEW.status = 'paid' THEN
    IF NOT (NEW.management_approved AND NEW.admin_authorised) THEN
      RAISE EXCEPTION 'Claim requires both management approval and office administrator authorisation before payment';
    END IF;
    NEW.paid_on := COALESCE(NEW.paid_on, CURRENT_DATE);
  ELSE
    NEW.paid_on := NULL;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_claims_payment_rules ON public.claims;
CREATE TRIGGER trg_claims_payment_rules
BEFORE INSERT OR UPDATE ON public.claims
FOR EACH ROW EXECUTE FUNCTION public.enforce_claim_payment_rules();

CREATE OR REPLACE FUNCTION public.enforce_travel_claim_payment_rules()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
BEGIN
  NEW.payment_due_date := public.claim_payment_due(NEW.claim_date);

  IF NEW.management_approved AND (TG_OP = 'INSERT' OR NOT OLD.management_approved) THEN
    IF uid IS NOT NULL AND NOT (public.has_role(uid, 'admin') OR public.has_role(uid, 'manager')) THEN
      RAISE EXCEPTION 'Only management may approve travel claims';
    END IF;
    NEW.management_approved_by := COALESCE(NEW.management_approved_by, uid);
    NEW.management_approved_at := COALESCE(NEW.management_approved_at, now());
  ELSIF NOT NEW.management_approved THEN
    NEW.management_approved_by := NULL;
    NEW.management_approved_at := NULL;
  END IF;

  IF NEW.admin_authorised AND (TG_OP = 'INSERT' OR NOT OLD.admin_authorised) THEN
    IF uid IS NOT NULL AND NOT public.has_role(uid, 'admin') THEN
      RAISE EXCEPTION 'Only the authorised office administrator may authorise travel claims';
    END IF;
    NEW.admin_authorised_by := COALESCE(NEW.admin_authorised_by, uid);
    NEW.admin_authorised_at := COALESCE(NEW.admin_authorised_at, now());
  ELSIF NOT NEW.admin_authorised THEN
    NEW.admin_authorised_by := NULL;
    NEW.admin_authorised_at := NULL;
  END IF;

  NEW.authorised := NEW.management_approved AND NEW.admin_authorised;

  IF NEW.paid THEN
    IF NOT (NEW.management_approved AND NEW.admin_authorised) THEN
      RAISE EXCEPTION 'Travel claim requires both management approval and office administrator authorisation before payment';
    END IF;
    NEW.paid_on := COALESCE(NEW.paid_on, CURRENT_DATE);
  ELSE
    NEW.paid_on := NULL;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_travel_claims_payment_rules ON public.travel_claims;
CREATE TRIGGER trg_travel_claims_payment_rules
BEFORE INSERT OR UPDATE ON public.travel_claims
FOR EACH ROW EXECUTE FUNCTION public.enforce_travel_claim_payment_rules();

UPDATE public.claims SET payment_due_date = public.claim_payment_due(submitted_on) WHERE payment_due_date IS NULL;
UPDATE public.travel_claims SET payment_due_date = public.claim_payment_due(claim_date) WHERE payment_due_date IS NULL;