BEGIN;
ALTER TABLE public.account_deletion_requests ALTER COLUMN clerk_user_id DROP NOT NULL;

CREATE TABLE public.account_deletion_jobs (
  request_id uuid PRIMARY KEY REFERENCES public.account_deletion_requests(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  email text NOT NULL,
  phase text NOT NULL DEFAULT 'storage' CHECK (phase IN ('storage','verify_storage','account','notify')),
  next_run_at timestamptz NOT NULL DEFAULT now() + interval '45 minutes',
  lease_id uuid,
  lease_until timestamptz
);
CREATE TABLE public.account_deletion_objects (
  request_id uuid NOT NULL REFERENCES public.account_deletion_jobs(request_id) ON DELETE CASCADE,
  object_key text NOT NULL,
  PRIMARY KEY (request_id, object_key)
);
CREATE TABLE public.account_deletion_token_blocks (
  clerk_user_id text PRIMARY KEY,
  expires_at timestamptz NOT NULL
);

CREATE FUNCTION public.enqueue_account_deletion(p_clerk_id text, p_email text)
RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE v_id uuid; v_user_id uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(p_clerk_id, 1603));
  SELECT id INTO v_user_id FROM public.users WHERE clerk_user_id=p_clerk_id FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  INSERT INTO public.account_deletion_requests(clerk_user_id) VALUES (p_clerk_id)
  ON CONFLICT(clerk_user_id) DO UPDATE SET clerk_user_id=EXCLUDED.clerk_user_id RETURNING id INTO v_id;
  INSERT INTO public.account_deletion_jobs(request_id,user_id,email)
  VALUES (v_id,v_user_id,p_email) ON CONFLICT DO NOTHING;
  INSERT INTO public.account_deletion_objects(request_id,object_key)
  SELECT v_id,object_key FROM public.media WHERE user_id=v_user_id
  UNION ALL SELECT v_id,'avatars/'||v_user_id::text||'.jpg'
  ON CONFLICT DO NOTHING;
  RETURN v_id;
END $$;

CREATE FUNCTION public.guard_media_account_deletion()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM 1 FROM public.users WHERE id=NEW.user_id FOR UPDATE;
  IF public.account_is_unavailable(NEW.user_id) THEN
    RAISE EXCEPTION 'account_unavailable' USING ERRCODE='22023';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_media_account_deletion BEFORE INSERT ON public.media
  FOR EACH ROW EXECUTE FUNCTION public.guard_media_account_deletion();

CREATE FUNCTION public.guard_user_recreation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(NEW.clerk_user_id, 1603));
  IF EXISTS (SELECT 1 FROM public.account_deletion_requests WHERE clerk_user_id=NEW.clerk_user_id)
    OR EXISTS (SELECT 1 FROM public.account_deletion_token_blocks
               WHERE clerk_user_id=NEW.clerk_user_id AND expires_at>now()) THEN
    RAISE EXCEPTION 'account_unavailable' USING ERRCODE='22023';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_user_recreation BEFORE INSERT OR UPDATE OF clerk_user_id ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.guard_user_recreation();

CREATE FUNCTION public.finish_account_deletion_data(p_request_id uuid,p_lease_id uuid)
RETURNS boolean LANGUAGE plpgsql AS $$
DECLARE v_user_id uuid;
BEGIN
  SELECT user_id INTO v_user_id FROM public.account_deletion_jobs
  WHERE request_id=p_request_id AND lease_id=p_lease_id AND phase='account' FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  IF EXISTS (SELECT 1 FROM public.users WHERE id=v_user_id) THEN
    PERFORM public.archive_account_deletion_conversations(v_user_id);
    DELETE FROM public.users WHERE id=v_user_id;
  END IF;
  UPDATE public.account_deletion_jobs SET phase='notify' WHERE request_id=p_request_id;
  RETURN true;
END $$;

REVOKE EXECUTE ON FUNCTION public.enqueue_account_deletion(text,text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.finish_account_deletion_data(uuid,uuid) FROM PUBLIC;
COMMIT;
