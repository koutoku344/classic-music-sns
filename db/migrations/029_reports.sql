-- STEP16-C: accept reports without storing a copy of the reported content.
BEGIN;

CREATE TABLE IF NOT EXISTS public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  target_type text NOT NULL
    CHECK (target_type IN ('post', 'comment', 'recruitment', 'profile', 'message')),
  target_id uuid NOT NULL,
  reason text NOT NULL CHECK (reason IN ('spam', 'inappropriate', 'rights_infringement', 'other')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (reporter_id, target_type, target_id)
);

COMMIT;
