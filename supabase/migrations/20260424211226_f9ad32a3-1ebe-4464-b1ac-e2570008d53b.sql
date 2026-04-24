-- Attachments table linking files to queries or actions
CREATE TABLE public.attachments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  query_id UUID REFERENCES public.queries(id) ON DELETE CASCADE,
  action_id UUID REFERENCES public.actions(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  mime_type TEXT,
  size_bytes BIGINT,
  uploaded_by UUID,
  uploaded_by_email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT attachment_parent_check CHECK (
    (query_id IS NOT NULL AND action_id IS NULL) OR
    (query_id IS NULL AND action_id IS NOT NULL)
  )
);

CREATE INDEX idx_attachments_query ON public.attachments(query_id);
CREATE INDEX idx_attachments_action ON public.attachments(action_id);

ALTER TABLE public.attachments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "auth read attachments" ON public.attachments
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "auth write attachments" ON public.attachments
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = uploaded_by);

CREATE POLICY "auth delete attachments" ON public.attachments
  FOR DELETE TO authenticated USING (
    has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'manager'::app_role)
    OR auth.uid() = uploaded_by
  );

-- Attach the universal audit trigger
CREATE TRIGGER trg_audit_attachments
AFTER INSERT OR UPDATE OR DELETE ON public.attachments
FOR EACH ROW EXECUTE FUNCTION public.log_audit();

-- Private storage bucket for attachment files
INSERT INTO storage.buckets (id, name, public)
VALUES ('attachments', 'attachments', false)
ON CONFLICT (id) DO NOTHING;

-- Storage policies: users put files under their own user-id folder
CREATE POLICY "auth read attachment files" ON storage.objects
  FOR SELECT TO authenticated USING (bucket_id = 'attachments');

CREATE POLICY "auth upload attachment files" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (
    bucket_id = 'attachments'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "auth delete attachment files" ON storage.objects
  FOR DELETE TO authenticated USING (
    bucket_id = 'attachments'
    AND (
      has_role(auth.uid(), 'admin'::app_role)
      OR has_role(auth.uid(), 'manager'::app_role)
      OR auth.uid()::text = (storage.foldername(name))[1]
    )
  );