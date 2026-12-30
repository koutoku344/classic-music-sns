BEGIN;
CREATE TABLE public.user_blocks (
  blocker_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  blocked_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);
CREATE INDEX user_blocks_reverse_idx ON public.user_blocks (blocked_id, blocker_id);
CREATE TABLE public.suspended_users (
  user_id uuid PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE, suspended_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.hidden_content (
  target_type text NOT NULL CHECK (target_type IN ('post', 'comment', 'recruitment', 'profile')),
  target_id uuid NOT NULL, hidden_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (target_type, target_id)
);
CREATE FUNCTION public.account_is_unavailable(p_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (SELECT 1 FROM public.suspended_users WHERE user_id = p_user_id)
    OR EXISTS (SELECT 1 FROM public.users u JOIN public.account_deletion_requests d
                ON d.clerk_user_id = u.clerk_user_id WHERE u.id = p_user_id)
$$;
CREATE FUNCTION public.has_user_block(p_first uuid, p_second uuid)
RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_blocks
  WHERE (blocker_id, blocked_id) IN ((p_first, p_second), (p_second, p_first)))
$$;
CREATE FUNCTION public.is_content_hidden(p_type text, p_id uuid)
RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (SELECT 1 FROM public.hidden_content WHERE target_type = p_type AND target_id = p_id)
$$;
CREATE FUNCTION public.can_view_content(p_owner uuid, p_viewer uuid)
RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT NOT public.account_is_unavailable(p_owner)
    AND NOT public.is_content_hidden('profile', p_owner)
    AND NOT public.has_user_block(p_owner, p_viewer)
    AND EXISTS (SELECT 1 FROM public.profiles pr WHERE pr.user_id = p_owner
      AND (pr.user_id = p_viewer OR pr.visibility = 'public'
        OR (pr.visibility = 'followers' AND EXISTS (
          SELECT 1 FROM public.follows f WHERE f.follower_id = p_viewer AND f.followee_id = p_owner AND f.status = 'accepted'
        ))))
$$;
COMMIT;
