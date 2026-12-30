BEGIN;

ALTER TABLE public.notifications ADD COLUMN support_thread_id uuid
  REFERENCES public.support_threads(id) ON DELETE CASCADE;
ALTER TABLE public.notifications DROP CONSTRAINT notifications_type_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_type_check CHECK (type IN (
  'post_like','post_comment','comment_reply','comment_like',
  'follow','follow_request','follow_accepted',
  'recruitment_application','recruitment_accepted','recruitment_rejected','direct_message',
  'support_reply'
));
ALTER TABLE public.notifications ADD CONSTRAINT notifications_support_reply_check
  CHECK ((type = 'support_reply') = (support_thread_id IS NOT NULL));
CREATE INDEX notifications_support_thread_idx ON public.notifications(support_thread_id)
  WHERE support_thread_id IS NOT NULL;

CREATE FUNCTION public.notify_support_reply() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO public.notifications(recipient_user_id, type, event_key, support_thread_id)
  SELECT owner_id, 'support_reply', 'support_reply:' || NEW.id, id
  FROM public.support_threads WHERE id = NEW.thread_id
  ON CONFLICT(event_key) DO NOTHING;
  RETURN NEW;
END $$;

CREATE TRIGGER support_reply_notify
AFTER INSERT ON public.support_messages
FOR EACH ROW WHEN (NEW.staff) EXECUTE FUNCTION public.notify_support_reply();

COMMIT;
