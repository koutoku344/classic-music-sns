-- STEP16-C: store support requests and their email delivery state.
BEGIN;

CREATE TABLE IF NOT EXISTS public.support_requests (
  id uuid PRIMARY KEY,
  category text NOT NULL CHECK (category IN ('bug', 'account', 'rights', 'other')),
  reply_email text NOT NULL CHECK (char_length(reply_email) BETWEEN 3 AND 254),
  message text NOT NULL CHECK (char_length(btrim(message)) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  email_sent_at timestamptz,
  email_attempts integer NOT NULL DEFAULT 0 CHECK (email_attempts BETWEEN 0 AND 5),
  next_email_attempt_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_support_requests_pending_email
  ON public.support_requests (next_email_attempt_at, id)
  WHERE email_sent_at IS NULL AND email_attempts < 5;

COMMIT;
