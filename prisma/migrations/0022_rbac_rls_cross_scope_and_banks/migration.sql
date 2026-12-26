-- Migration Up: 0022_rbac_rls_cross_scope_and_banks
-- 1. Hardens RLS WITH CHECK on curriculum_units, unit_sections, section_topics so scoped collaborators
--    cannot reparent (cross-scope move) rows into a level/unit/section outside their authorized scope
--    directly via PostgreSQL/Supabase REST API (closes AUD-04 at RLS layer too).
-- 2. Adds language-scoped write RLS policies for HiraganaChar, HiraganaWord, ReadingSentence,
--    GameStage, GameLevel, ChallengeConfig, and quest_templates so Owner & Full Collaborator
--    can manage their own language's banks while Student & Non-Collaborator remain strictly denied.
-- Safe & Idempotent.

-- ============================================================================
-- 1. Prevent cross-scope parent moves via RLS WITH CHECK + BEFORE UPDATE guard
-- ============================================================================
CREATE OR REPLACE FUNCTION public.fn_guard_curriculum_reparent()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid TEXT := public.current_auth_uid();
BEGIN
  -- Trusted server-side calls (no JWT) or Super Admin bypass guard
  IF v_uid IS NULL OR public.is_super_admin() THEN
    RETURN NEW;
  END IF;

  IF TG_TABLE_NAME = 'curriculum_units' THEN
    IF NEW."language_id" IS DISTINCT FROM OLD."language_id" THEN
      RAISE EXCEPTION 'Tidak diizinkan memindahkan unit lintas bahasa.';
    END IF;
    IF NEW."level_id" IS DISTINCT FROM OLD."level_id"
       AND NOT public.can_edit_level(NEW."level_id") THEN
      RAISE EXCEPTION 'Anda tidak memiliki izin pada level tujuan.';
    END IF;
  ELSIF TG_TABLE_NAME = 'unit_sections' THEN
    IF NEW."language_id" IS DISTINCT FROM OLD."language_id" THEN
      RAISE EXCEPTION 'Tidak diizinkan memindahkan bagian lintas bahasa.';
    END IF;
    IF NEW."unit_id" IS DISTINCT FROM OLD."unit_id"
       AND NOT public.can_edit_unit(NEW."unit_id") THEN
      RAISE EXCEPTION 'Anda tidak memiliki izin pada unit tujuan.';
    END IF;
  ELSIF TG_TABLE_NAME = 'section_topics' THEN
    IF NEW."language_id" IS DISTINCT FROM OLD."language_id" THEN
      RAISE EXCEPTION 'Tidak diizinkan memindahkan pembahasan lintas bahasa.';
    END IF;
    IF NEW."section_id" IS DISTINCT FROM OLD."section_id"
       AND NOT public.can_edit_section(NEW."section_id") THEN
      RAISE EXCEPTION 'Anda tidak memiliki izin pada bagian tujuan.';
    END IF;
  ELSIF TG_TABLE_NAME = 'topic_materials' THEN
    IF NEW."language_id" IS DISTINCT FROM OLD."language_id" THEN
      RAISE EXCEPTION 'Tidak diizinkan memindahkan materi lintas bahasa.';
    END IF;
    IF NEW."topic_id" IS DISTINCT FROM OLD."topic_id"
       AND NOT public.can_edit_topic(NEW."topic_id") THEN
      RAISE EXCEPTION 'Anda tidak memiliki izin pada pembahasan tujuan.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_unit_reparent ON "curriculum_units";
CREATE TRIGGER trg_guard_unit_reparent
BEFORE UPDATE ON "curriculum_units"
FOR EACH ROW
EXECUTE FUNCTION public.fn_guard_curriculum_reparent();

DROP TRIGGER IF EXISTS trg_guard_section_reparent ON "unit_sections";
CREATE TRIGGER trg_guard_section_reparent
BEFORE UPDATE ON "unit_sections"
FOR EACH ROW
EXECUTE FUNCTION public.fn_guard_curriculum_reparent();

DROP TRIGGER IF EXISTS trg_guard_topic_reparent ON "section_topics";
CREATE TRIGGER trg_guard_topic_reparent
BEFORE UPDATE ON "section_topics"
FOR EACH ROW
EXECUTE FUNCTION public.fn_guard_curriculum_reparent();

DROP TRIGGER IF EXISTS trg_guard_material_reparent ON "topic_materials";
CREATE TRIGGER trg_guard_material_reparent
BEFORE UPDATE ON "topic_materials"
FOR EACH ROW
EXECUTE FUNCTION public.fn_guard_curriculum_reparent();

-- ============================================================================
-- 2. Language-scoped write RLS policies for Bank & Game tables
-- ============================================================================
DROP POLICY IF EXISTS "hiragana_char_write_lang" ON "HiraganaChar";
CREATE POLICY "hiragana_char_write_lang" ON "HiraganaChar"
  FOR ALL
  USING (public.can_edit_language("languageId"))
  WITH CHECK (public.can_edit_language("languageId"));

DROP POLICY IF EXISTS "hiragana_word_write_lang" ON "HiraganaWord";
CREATE POLICY "hiragana_word_write_lang" ON "HiraganaWord"
  FOR ALL
  USING (public.can_edit_language("languageId"))
  WITH CHECK (public.can_edit_language("languageId"));

DROP POLICY IF EXISTS "reading_sentence_write_lang" ON "ReadingSentence";
CREATE POLICY "reading_sentence_write_lang" ON "ReadingSentence"
  FOR ALL
  USING (public.can_edit_language("languageId"))
  WITH CHECK (public.can_edit_language("languageId"));

DROP POLICY IF EXISTS "game_stage_write_lang" ON "GameStage";
CREATE POLICY "game_stage_write_lang" ON "GameStage"
  FOR ALL
  USING (public.can_edit_language("languageId"))
  WITH CHECK (public.can_edit_language("languageId"));

DROP POLICY IF EXISTS "game_level_write_lang" ON "GameLevel";
CREATE POLICY "game_level_write_lang" ON "GameLevel"
  FOR ALL
  USING (public.can_edit_language("languageId"))
  WITH CHECK (public.can_edit_language("languageId"));

DROP POLICY IF EXISTS "challenge_config_write_lang" ON "ChallengeConfig";
CREATE POLICY "challenge_config_write_lang" ON "ChallengeConfig"
  FOR ALL
  USING ("languageId" IS NOT NULL AND public.can_edit_language("languageId"))
  WITH CHECK ("languageId" IS NOT NULL AND public.can_edit_language("languageId"));

DROP POLICY IF EXISTS "quest_templates_read_active" ON "quest_templates";
CREATE POLICY "quest_templates_read_active" ON "quest_templates"
  FOR SELECT USING (
    "isActive" = true OR public.current_app_role() IN ('teacher', 'super_admin')
  );

DROP POLICY IF EXISTS "quest_templates_write_lang" ON "quest_templates";
CREATE POLICY "quest_templates_write_lang" ON "quest_templates"
  FOR ALL
  USING (
    public.is_super_admin()
    OR ("languageId" IS NOT NULL AND public.can_edit_language("languageId"))
  )
  WITH CHECK (
    public.is_super_admin()
    OR ("languageId" IS NOT NULL AND public.can_edit_language("languageId"))
  );
