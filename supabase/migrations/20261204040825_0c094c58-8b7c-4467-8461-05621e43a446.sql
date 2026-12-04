CREATE TABLE public.sent_emails (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid,
  email text NOT NULL,
  kind text NOT NULL,
  subject text,
  sender text,
  link text,
  sent_by uuid,
  sent_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.sent_emails TO authenticated;
GRANT ALL ON public.sent_emails TO service_role;
ALTER TABLE public.sent_emails ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins can read sent emails" ON public.sent_emails
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE INDEX sent_emails_user_idx ON public.sent_emails (user_id, sent_at DESC);
CREATE INDEX sent_emails_email_idx ON public.sent_emails (lower(email));