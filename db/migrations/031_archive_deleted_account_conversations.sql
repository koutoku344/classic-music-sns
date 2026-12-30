-- STEP16-C: retain only the other participant's side of a closed account's DM history.
BEGIN;

ALTER TABLE public.conversations ALTER COLUMN user_a_id DROP NOT NULL;
ALTER TABLE public.conversations ALTER COLUMN user_b_id DROP NOT NULL;
ALTER TABLE public.conversations ADD CONSTRAINT conversation_retains_participant
  CHECK (user_a_id IS NOT NULL OR user_b_id IS NOT NULL);

CREATE FUNCTION public.archive_account_deletion_conversations(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
  -- Only the account deletion job may prepare a conversation for removal.
  PERFORM 1
  FROM public.users u
  JOIN public.account_deletion_requests r ON r.clerk_user_id = u.clerk_user_id
  WHERE u.id = p_user_id AND r.status = 'processing'
  FOR UPDATE OF u;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'account_deletion_not_processing' USING ERRCODE = '22023';
  END IF;

  PERFORM 1
  FROM public.conversations c
  WHERE p_user_id IN (c.user_a_id, c.user_b_id)
    AND c.user_a_id IS NOT NULL AND c.user_b_id IS NOT NULL
  ORDER BY c.id
  FOR UPDATE;

  -- Current direct messages store text only. Remove the departing member's
  -- text before detaching their account, in the same transaction.
  DELETE FROM public.direct_messages dm
  USING public.conversations c
  WHERE dm.conversation_id = c.id AND dm.sender_id = p_user_id
    AND p_user_id IN (c.user_a_id, c.user_b_id)
    AND c.user_a_id IS NOT NULL AND c.user_b_id IS NOT NULL;

  UPDATE public.conversations c
  SET user_a_id = NULLIF(c.user_a_id, p_user_id),
      user_b_id = NULLIF(c.user_b_id, p_user_id)
  WHERE p_user_id IN (c.user_a_id, c.user_b_id)
    AND c.user_a_id IS NOT NULL AND c.user_b_id IS NOT NULL;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.archive_account_deletion_conversations(uuid) FROM PUBLIC;

COMMIT;
