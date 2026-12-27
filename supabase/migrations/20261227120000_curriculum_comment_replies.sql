CREATE TABLE IF NOT EXISTS public.curriculum_comment_replies (
  id TEXT PRIMARY KEY,
  comment_id TEXT NOT NULL REFERENCES public.curriculum_comments(id) ON DELETE CASCADE ON UPDATE CASCADE,
  author_id TEXT NOT NULL REFERENCES public."User"(id) ON DELETE CASCADE ON UPDATE CASCADE,
  content TEXT NOT NULL,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS curriculum_comment_replies_comment_created_idx
  ON public.curriculum_comment_replies(comment_id, created_at);
CREATE INDEX IF NOT EXISTS curriculum_comment_replies_author_created_idx
  ON public.curriculum_comment_replies(author_id, created_at);

ALTER TABLE public.curriculum_comment_replies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS comment_replies_select ON public.curriculum_comment_replies;
CREATE POLICY comment_replies_select ON public.curriculum_comment_replies
  FOR SELECT USING (public.current_app_role() IN ('teacher', 'super_admin'));

DROP POLICY IF EXISTS comment_replies_insert ON public.curriculum_comment_replies;
CREATE POLICY comment_replies_insert ON public.curriculum_comment_replies
  FOR INSERT WITH CHECK (
    public.current_app_role() IN ('teacher', 'super_admin')
    AND author_id = public.current_auth_uid()
    AND EXISTS (
      SELECT 1 FROM public.curriculum_comments c
      WHERE c.id = comment_id AND c.status = 'open'
    )
  );
