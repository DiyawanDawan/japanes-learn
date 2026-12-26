-- Migration Up: 0020_rbac_rls_hardening
-- Closes audit findings AUD-01, AUD-02, AUD-03, AUD-08, AUD-09:
--  - AUD-01: Guards curriculum_collaborators UPDATE (no self-accept on access requests, no scope escalation)
--            and supports teacher requestAccess INSERT via RLS.
--  - AUD-02: Prevents non-super_admin from changing languages.created_by (ownership hijack).
--  - AUD-03: Adds WITH CHECK + trigger on curriculum_comments UPDATE (no comment self-resolve).
--  - AUD-08: Adds persistent request_note column on curriculum_collaborators.
--  - AUD-09: Removes redundant legacy RLS policies & scopes bank table SELECT to active languages or teachers.
-- Safe & Idempotent.

-- ============================================================================
-- 1. AUD-08: Add request_note column to curriculum_collaborators
-- ============================================================================
ALTER TABLE "curriculum_collaborators"
  ADD COLUMN IF NOT EXISTS "request_note" TEXT;

-- ============================================================================
-- 2. AUD-01: Harden curriculum_collaborators RLS + BEFORE UPDATE guard trigger
-- ============================================================================
CREATE OR REPLACE FUNCTION public.fn_guard_collaborator_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid TEXT := public.current_auth_uid();
BEGIN
  -- Trusted server-side calls (no JWT claim) or super_admin bypass guard
  IF v_uid IS NULL OR public.is_super_admin() THEN
    RETURN NEW;
  END IF;

  -- Immutable identity/ownership columns for non-super_admin
  IF NEW."language_id" IS DISTINCT FROM OLD."language_id"
     OR NEW."owner_id" IS DISTINCT FROM OLD."owner_id"
     OR NEW."collaborator_user_id" IS DISTINCT FROM OLD."collaborator_user_id"
     OR NEW."invited_by" IS DISTINCT FROM OLD."invited_by" THEN
    RAISE EXCEPTION 'Tidak diizinkan mengubah identitas kolaborasi.';
  END IF;

  -- Collaborator (non-owner) updating their own row
  IF v_uid = OLD."collaborator_user_id" AND v_uid <> OLD."owner_id" THEN
    -- Cannot alter scope or edit permission
    IF NEW."access_scope" IS DISTINCT FROM OLD."access_scope"
       OR NEW."scope_target_id" IS DISTINCT FROM OLD."scope_target_id"
       OR NEW."can_edit" IS DISTINCT FROM OLD."can_edit" THEN
      RAISE EXCEPTION 'Kolaborator tidak dapat mengubah cakupan atau hak editnya sendiri.';
    END IF;

    -- Cannot self-approve own access request (invited_by = collaborator_user_id)
    IF NEW."status" IS DISTINCT FROM OLD."status" THEN
      IF OLD."invited_by" = OLD."collaborator_user_id" THEN
        RAISE EXCEPTION 'Hanya pemilik bahasa yang dapat menyetujui permintaan akses ini.';
      END IF;
      IF OLD."status" <> 'pending' OR NEW."status" NOT IN ('accepted', 'rejected') THEN
        RAISE EXCEPTION 'Perubahan status undangan tidak valid.';
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  -- Language Owner updating collaborator row
  IF v_uid = OLD."owner_id" THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Anda tidak memiliki izin untuk mengubah data kolaborator ini.';
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_collaborator_update ON "curriculum_collaborators";
CREATE TRIGGER trg_guard_collaborator_update
BEFORE UPDATE ON "curriculum_collaborators"
FOR EACH ROW
EXECUTE FUNCTION public.fn_guard_collaborator_update();

DROP POLICY IF EXISTS "collaborators_insert" ON "curriculum_collaborators";
CREATE POLICY "collaborators_insert" ON "curriculum_collaborators"
  FOR INSERT WITH CHECK (
    public.is_super_admin()
    OR (
      -- Owner inviting a teacher
      public.current_app_role() = 'teacher'
      AND "owner_id" = public.current_auth_uid()
      AND "invited_by" = public.current_auth_uid()
      AND "status" = 'pending'
      AND EXISTS (
        SELECT 1 FROM "languages" l
        WHERE l."id" = "language_id" AND l."created_by" = public.current_auth_uid()
      )
    )
    OR (
      -- Teacher requesting edit access (must start pending, cannot self-approve)
      public.current_app_role() = 'teacher'
      AND "collaborator_user_id" = public.current_auth_uid()
      AND "invited_by" = public.current_auth_uid()
      AND "status" = 'pending'
      AND EXISTS (
        SELECT 1 FROM "languages" l
        WHERE l."id" = "language_id" AND l."created_by" = "owner_id"
      )
    )
  );

DROP POLICY IF EXISTS "collaborators_update" ON "curriculum_collaborators";
CREATE POLICY "collaborators_update" ON "curriculum_collaborators"
  FOR UPDATE
  USING (
    public.is_super_admin()
    OR "owner_id" = public.current_auth_uid()
    OR (
      "collaborator_user_id" = public.current_auth_uid()
      AND "invited_by" <> "collaborator_user_id"
      AND "status" = 'pending'
    )
  )
  WITH CHECK (
    public.is_super_admin()
    OR "owner_id" = public.current_auth_uid()
    OR (
      "collaborator_user_id" = public.current_auth_uid()
      AND "invited_by" <> "collaborator_user_id"
      AND "status" IN ('accepted', 'rejected')
    )
  );

-- ============================================================================
-- 3. AUD-02: Prevent non-super_admin from hijacking languages.created_by
-- ============================================================================
CREATE OR REPLACE FUNCTION public.fn_guard_language_owner()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid TEXT := public.current_auth_uid();
BEGIN
  IF v_uid IS NULL OR public.is_super_admin() THEN
    RETURN NEW;
  END IF;

  IF NEW."created_by" IS DISTINCT FROM OLD."created_by" THEN
    RAISE EXCEPTION 'Kepemilikan bahasa tidak dapat diubah selain oleh Super Admin.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_language_owner ON "languages";
CREATE TRIGGER trg_guard_language_owner
BEFORE UPDATE ON "languages"
FOR EACH ROW
EXECUTE FUNCTION public.fn_guard_language_owner();

-- ============================================================================
-- 4. AUD-03: Prevent comment author from self-resolving via RLS
-- ============================================================================
CREATE OR REPLACE FUNCTION public.fn_guard_comment_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid TEXT := public.current_auth_uid();
  v_is_owner BOOLEAN;
BEGIN
  IF v_uid IS NULL OR public.is_super_admin() THEN
    RETURN NEW;
  END IF;

  IF NEW."language_id" IS DISTINCT FROM OLD."language_id"
     OR NEW."target_type" IS DISTINCT FROM OLD."target_type"
     OR NEW."target_id" IS DISTINCT FROM OLD."target_id"
     OR NEW."author_id" IS DISTINCT FROM OLD."author_id" THEN
    RAISE EXCEPTION 'Atribut inti komentar tidak dapat diubah.';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM "languages" l
    WHERE l."id" = OLD."language_id" AND l."created_by" = v_uid
  ) INTO v_is_owner;

  IF NOT v_is_owner THEN
    IF NEW."status" IS DISTINCT FROM OLD."status"
       OR NEW."resolved_by" IS DISTINCT FROM OLD."resolved_by"
       OR NEW."resolved_at" IS DISTINCT FROM OLD."resolved_at" THEN
      RAISE EXCEPTION 'Hanya pemilik bahasa atau Super Admin yang dapat mengubah status selesai komentar.';
    END IF;
    IF OLD."author_id" <> v_uid OR OLD."status" <> 'open' THEN
      RAISE EXCEPTION 'Anda hanya dapat mengubah komentar milik sendiri yang masih terbuka.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_comment_update ON "curriculum_comments";
CREATE TRIGGER trg_guard_comment_update
BEFORE UPDATE ON "curriculum_comments"
FOR EACH ROW
EXECUTE FUNCTION public.fn_guard_comment_update();

DROP POLICY IF EXISTS "comments_update" ON "curriculum_comments";
CREATE POLICY "comments_update" ON "curriculum_comments"
  FOR UPDATE
  USING (
    public.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM "languages" l
      WHERE l."id" = "language_id" AND l."created_by" = public.current_auth_uid()
    )
    OR ("author_id" = public.current_auth_uid() AND "status" = 'open')
  )
  WITH CHECK (
    public.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM "languages" l
      WHERE l."id" = "language_id" AND l."created_by" = public.current_auth_uid()
    )
    OR ("author_id" = public.current_auth_uid() AND "status" = 'open')
  );

-- ============================================================================
-- 5. AUD-09: Clean redundant legacy policies & scope bank SELECT to active langs
-- ============================================================================
DROP POLICY IF EXISTS "languages_read_active" ON "languages";
DROP POLICY IF EXISTS "languages_super_admin_all" ON "languages";
DROP POLICY IF EXISTS "user_lang_progress_own" ON "user_language_progress";

DROP POLICY IF EXISTS "hiragana_char_read_all" ON "HiraganaChar";
CREATE POLICY "hiragana_char_read_active" ON "HiraganaChar"
  FOR SELECT USING (
    public.current_app_role() IN ('teacher', 'super_admin')
    OR EXISTS (
      SELECT 1 FROM "languages" l
      WHERE l."id" = "languageId" AND l."is_active" = true
    )
  );

DROP POLICY IF EXISTS "hiragana_word_read_all" ON "HiraganaWord";
CREATE POLICY "hiragana_word_read_active" ON "HiraganaWord"
  FOR SELECT USING (
    public.current_app_role() IN ('teacher', 'super_admin')
    OR EXISTS (
      SELECT 1 FROM "languages" l
      WHERE l."id" = "languageId" AND l."is_active" = true
    )
  );

DROP POLICY IF EXISTS "reading_sentence_read_all" ON "ReadingSentence";
CREATE POLICY "reading_sentence_read_active" ON "ReadingSentence"
  FOR SELECT USING (
    public.current_app_role() IN ('teacher', 'super_admin')
    OR EXISTS (
      SELECT 1 FROM "languages" l
      WHERE l."id" = "languageId" AND l."is_active" = true
    )
  );

DROP POLICY IF EXISTS "game_stage_read_all" ON "GameStage";
CREATE POLICY "game_stage_read_active" ON "GameStage"
  FOR SELECT USING (
    public.current_app_role() IN ('teacher', 'super_admin')
    OR EXISTS (
      SELECT 1 FROM "languages" l
      WHERE l."id" = "languageId" AND l."is_active" = true
    )
  );

DROP POLICY IF EXISTS "game_level_read_all" ON "GameLevel";
CREATE POLICY "game_level_read_active" ON "GameLevel"
  FOR SELECT USING (
    public.current_app_role() IN ('teacher', 'super_admin')
    OR EXISTS (
      SELECT 1 FROM "languages" l
      WHERE l."id" = "languageId" AND l."is_active" = true
    )
  );
