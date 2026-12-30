BEGIN;
CREATE TABLE public.support_threads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  category text NOT NULL CHECK (category IN ('bug','account','rights','other')),
  created_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz
);
CREATE INDEX support_threads_owner_idx ON public.support_threads(owner_id, created_at DESC);
CREATE TABLE public.support_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id uuid NOT NULL REFERENCES public.support_threads(id) ON DELETE CASCADE,
  staff boolean NOT NULL,
  body text NOT NULL CHECK (length(btrim(body)) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX support_messages_thread_idx ON public.support_messages(thread_id, created_at, id);
ALTER TABLE public.reports ADD COLUMN resolved_at timestamptz;
ALTER TABLE public.reports ADD COLUMN disposition text CHECK (disposition IN ('resolved','no_action'));
ALTER TABLE public.reports ADD CONSTRAINT report_disposition_consistent CHECK ((resolved_at IS NULL) = (disposition IS NULL));
CREATE TABLE public.moderation_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid NOT NULL REFERENCES public.reports(id) ON DELETE CASCADE,
  operator_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  action text NOT NULL CHECK (action IN ('hide','restore','suspend','unsuspend','resolve','no_action')),
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 1 AND 500),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX moderation_actions_report_idx ON public.moderation_actions(report_id, created_at);
COMMIT;
