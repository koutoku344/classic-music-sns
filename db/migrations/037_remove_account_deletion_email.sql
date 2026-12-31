BEGIN;

LOCK TABLE public.account_deletion_jobs IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.account_deletion_jobs WHERE lease_until > clock_timestamp()) THEN
    RAISE EXCEPTION 'account_deletion_jobs_active';
  END IF;
END $$;

-- The old worker moved a job to notify only after deleting its account and data.
UPDATE public.account_deletion_requests r
SET status='completed', completed_at=now(), clerk_user_id=NULL
FROM public.account_deletion_jobs j
WHERE j.request_id=r.id AND j.phase='notify';
DELETE FROM public.account_deletion_jobs WHERE phase='notify';

ALTER TABLE public.account_deletion_jobs DROP COLUMN email;
ALTER TABLE public.account_deletion_jobs DROP CONSTRAINT account_deletion_jobs_phase_check;
ALTER TABLE public.account_deletion_jobs ADD CONSTRAINT account_deletion_jobs_phase_check
  CHECK (phase IN ('storage','verify_storage','account'));

DROP FUNCTION public.enqueue_account_deletion(text,text);
CREATE FUNCTION public.enqueue_account_deletion(p_clerk_id text)
RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE v_id uuid; v_user_id uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(p_clerk_id, 1603));
  SELECT id INTO v_user_id FROM public.users WHERE clerk_user_id=p_clerk_id FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;

  INSERT INTO public.account_deletion_requests(clerk_user_id) VALUES (p_clerk_id)
  ON CONFLICT(clerk_user_id) DO UPDATE SET clerk_user_id=EXCLUDED.clerk_user_id RETURNING id INTO v_id;
  INSERT INTO public.account_deletion_jobs(request_id,user_id)
  VALUES (v_id,v_user_id) ON CONFLICT DO NOTHING;
  INSERT INTO public.account_deletion_objects(request_id,object_key)
  SELECT v_id,object_key FROM public.media WHERE user_id=v_user_id
  UNION ALL SELECT v_id,'avatars/'||v_user_id::text||'.jpg'
  ON CONFLICT DO NOTHING;
  RETURN v_id;
END $$;

CREATE OR REPLACE FUNCTION public.finish_account_deletion_data(p_request_id uuid,p_lease_id uuid)
RETURNS boolean LANGUAGE plpgsql AS $$
DECLARE v_user_id uuid; v_clerk_id text;
BEGIN
  SELECT j.user_id,r.clerk_user_id INTO v_user_id,v_clerk_id
  FROM public.account_deletion_jobs j JOIN public.account_deletion_requests r ON r.id=j.request_id
  WHERE j.request_id=p_request_id AND j.lease_id=p_lease_id AND j.phase='account'
  FOR UPDATE OF j;
  IF NOT FOUND THEN RETURN false; END IF;

  IF EXISTS (SELECT 1 FROM public.users WHERE id=v_user_id) THEN
    PERFORM public.archive_account_deletion_conversations(v_user_id);
    DELETE FROM public.users WHERE id=v_user_id;
  END IF;

  INSERT INTO public.account_deletion_token_blocks(clerk_user_id,expires_at)
  VALUES (v_clerk_id,now()+interval '24 hours')
  ON CONFLICT(clerk_user_id) DO UPDATE SET expires_at=EXCLUDED.expires_at;

  UPDATE public.account_deletion_requests
  SET status='completed', completed_at=now(), clerk_user_id=NULL WHERE id=p_request_id;
  DELETE FROM public.account_deletion_jobs WHERE request_id=p_request_id;
  RETURN true;
END $$;

REVOKE EXECUTE ON FUNCTION public.enqueue_account_deletion(text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.finish_account_deletion_data(uuid,uuid) FROM PUBLIC;
COMMIT;
