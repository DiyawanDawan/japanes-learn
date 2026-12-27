DROP POLICY IF EXISTS comment_replies_update ON public.curriculum_comment_replies;
CREATE POLICY comment_replies_update ON public.curriculum_comment_replies
  FOR UPDATE
  USING (
    public.is_super_admin()
    OR (
      public.current_app_role() = 'teacher'
      AND author_id = public.current_auth_uid()
    )
  )
  WITH CHECK (
    public.is_super_admin()
    OR (
      public.current_app_role() = 'teacher'
      AND author_id = public.current_auth_uid()
    )
  );

DROP POLICY IF EXISTS comment_replies_delete ON public.curriculum_comment_replies;
CREATE POLICY comment_replies_delete ON public.curriculum_comment_replies
  FOR DELETE
  USING (
    public.is_super_admin()
    OR (
      public.current_app_role() = 'teacher'
      AND author_id = public.current_auth_uid()
    )
  );
