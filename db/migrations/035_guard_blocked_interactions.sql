BEGIN;
CREATE FUNCTION public.lock_interaction_pair(p_first uuid, p_second uuid)
RETURNS void LANGUAGE sql AS $$
  SELECT pg_advisory_xact_lock(hashtextextended(LEAST(p_first,p_second)::text || GREATEST(p_first,p_second)::text, 1604))
$$;
CREATE FUNCTION public.block_user(p_blocker uuid, p_target uuid)
RETURNS boolean LANGUAGE plpgsql AS $$
BEGIN
  IF p_blocker = p_target THEN RETURN false; END IF;
  PERFORM public.lock_interaction_pair(p_blocker,p_target);
  IF NOT EXISTS (SELECT 1 FROM public.users WHERE id=p_target) THEN RETURN false; END IF;
  INSERT INTO public.user_blocks(blocker_id,blocked_id) VALUES (p_blocker,p_target) ON CONFLICT DO NOTHING;
  DELETE FROM public.follows WHERE (follower_id,followee_id) IN ((p_blocker,p_target),(p_target,p_blocker));
  RETURN true;
END $$;
CREATE FUNCTION public.check_interaction_pair(p_actor uuid,p_target uuid)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF p_target IS NULL THEN RETURN; END IF;
  PERFORM public.lock_interaction_pair(p_actor,p_target);
  IF public.has_user_block(p_actor,p_target)
    OR public.account_is_unavailable(p_actor) OR public.account_is_unavailable(p_target) THEN
    RAISE EXCEPTION 'interaction_unavailable' USING ERRCODE='22023';
  END IF;
END $$;
CREATE FUNCTION public.guard_interaction()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE owner_id uuid; reply_author uuid;
BEGIN
  CASE TG_TABLE_NAME
    WHEN 'follows' THEN
      PERFORM public.check_interaction_pair(NEW.follower_id,NEW.followee_id);
    WHEN 'direct_messages' THEN
      SELECT CASE WHEN user_a_id=NEW.sender_id THEN user_b_id ELSE user_a_id END INTO owner_id
      FROM public.conversations WHERE id=NEW.conversation_id AND NEW.sender_id IN (user_a_id,user_b_id);
      IF owner_id IS NULL THEN RAISE EXCEPTION 'interaction_unavailable' USING ERRCODE='22023'; END IF;
      PERFORM public.check_interaction_pair(NEW.sender_id,owner_id);
    WHEN 'recruitment_applications' THEN
      SELECT user_id INTO owner_id FROM public.recruitments WHERE id=NEW.recruitment_id;
      PERFORM public.check_interaction_pair(NEW.applicant_id,owner_id);
    WHEN 'post_comments' THEN
      SELECT user_id INTO owner_id FROM public.posts WHERE id=NEW.post_id;
      PERFORM public.check_interaction_pair(NEW.user_id,owner_id);
      SELECT user_id INTO reply_author FROM public.post_comments WHERE id=NEW.reply_to_comment_id;
      PERFORM public.check_interaction_pair(NEW.user_id,reply_author);
    WHEN 'post_likes' THEN
      SELECT user_id INTO owner_id FROM public.posts WHERE id=NEW.post_id;
      PERFORM public.check_interaction_pair(NEW.user_id,owner_id);
    WHEN 'post_comment_likes' THEN
      SELECT c.user_id,p.user_id INTO reply_author,owner_id
      FROM public.post_comments c JOIN public.posts p ON p.id=c.post_id WHERE c.id=NEW.comment_id;
      PERFORM public.check_interaction_pair(NEW.user_id,owner_id);
      PERFORM public.check_interaction_pair(NEW.user_id,reply_author);
  END CASE;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_follow_interaction BEFORE INSERT OR UPDATE ON public.follows
  FOR EACH ROW WHEN (NEW.status IN ('pending','accepted')) EXECUTE FUNCTION public.guard_interaction();
CREATE TRIGGER guard_dm_interaction BEFORE INSERT ON public.direct_messages
  FOR EACH ROW EXECUTE FUNCTION public.guard_interaction();
CREATE TRIGGER guard_recruitment_interaction BEFORE INSERT OR UPDATE ON public.recruitment_applications
  FOR EACH ROW WHEN (NEW.status IN ('pending','accepted')) EXECUTE FUNCTION public.guard_interaction();
CREATE TRIGGER guard_comment_interaction BEFORE INSERT ON public.post_comments
  FOR EACH ROW EXECUTE FUNCTION public.guard_interaction();
CREATE TRIGGER guard_like_interaction BEFORE INSERT ON public.post_likes
  FOR EACH ROW EXECUTE FUNCTION public.guard_interaction();
CREATE TRIGGER guard_comment_like_interaction BEFORE INSERT ON public.post_comment_likes
  FOR EACH ROW EXECUTE FUNCTION public.guard_interaction();
COMMIT;
