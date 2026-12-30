-- STEP16-C: persist account deletion requests independently of the user row.
BEGIN;

CREATE TABLE IF NOT EXISTS public.account_deletion_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clerk_user_id text NOT NULL UNIQUE CHECK (btrim(clerk_user_id) <> ''),
  status text NOT NULL DEFAULT 'requested'
    CHECK (status IN ('requested', 'processing', 'completed')),
  requested_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  CONSTRAINT account_deletion_requests_completion_check CHECK (
    (status = 'completed') = (completed_at IS NOT NULL)
    AND (completed_at IS NULL OR completed_at >= requested_at)
  )
);

-- Keep the request addressable after the corresponding users row is deleted.
-- The unique Clerk ID allows duplicate submissions to resolve to one request.
CREATE INDEX IF NOT EXISTS idx_account_deletion_requests_pending
  ON public.account_deletion_requests (requested_at, id)
  WHERE status IN ('requested', 'processing');

COMMIT;
