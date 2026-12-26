-- Migration Up: 0019_collaborator_level_scope
-- Extends curriculum_collaborators.access_scope to include 'level' (Hanya Level Tertentu)
-- and updates notification trigger & RLS helper functions accordingly.

ALTER TABLE "curriculum_collaborators"
  DROP CONSTRAINT IF EXISTS "curriculum_collaborators_scope_chk";

ALTER TABLE "curriculum_collaborators"
  ADD CONSTRAINT "curriculum_collaborators_scope_chk"
  CHECK ("access_scope" IN ('full_language', 'level', 'unit', 'section', 'topic'));

-- Update invitation notification trigger to include 'level' label
CREATE OR REPLACE FUNCTION public.fn_notify_collaborator_invited()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_inviter_name TEXT;
  v_lang_code TEXT;
  v_lang_name TEXT;
  v_scope_label TEXT;
BEGIN
  IF NEW."collaborator_user_id" <> NEW."invited_by" THEN
    SELECT u."name" INTO v_inviter_name FROM "User" u WHERE u."id" = NEW."invited_by";
    SELECT l."code", l."name" INTO v_lang_code, v_lang_name FROM "languages" l WHERE l."id" = NEW."language_id";
    v_scope_label := CASE NEW."access_scope"
      WHEN 'full_language' THEN 'Semua Kurikulum Bahasa Ini'
      WHEN 'level' THEN 'Level Tertentu'
      WHEN 'unit' THEN 'Unit Tertentu'
      WHEN 'section' THEN 'Bagian Tertentu'
      WHEN 'topic' THEN 'Pembahasan Tertentu'
      ELSE 'Kurikulum'
    END;

    INSERT INTO "notifications" (
      "id", "recipient_user_id", "actor_user_id", "type",
      "title", "message", "target_type", "target_id", "action_href"
    ) VALUES (
      'ntf_' || md5(random()::text || clock_timestamp()::text || NEW."collaborator_user_id"),
      NEW."collaborator_user_id",
      NEW."invited_by",
      'collaborator_invited',
      'Undangan kolaborasi di ' || COALESCE(v_lang_name, 'Kurikulum'),
      COALESCE(v_inviter_name, 'Pemilik bahasa') || ' mengundang Anda sebagai editor (' || v_scope_label || '). Buka untuk menerima atau menolak.',
      'collaborator',
      NEW."id",
      '/admin?tab=collaborators&lang=' || COALESCE(v_lang_code, 'ja')
    );
  END IF;
  RETURN NEW;
END;
$$;

-- Add can_edit_level helper and cascade level permission into can_edit_unit
CREATE OR REPLACE FUNCTION public.can_edit_level(p_level_id TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM "language_levels" lv
    WHERE lv."id" = p_level_id
      AND (
        public.can_edit_language(lv."language_id")
        OR EXISTS (
          SELECT 1 FROM "curriculum_collaborators" c
          WHERE c."language_id" = lv."language_id"
            AND c."collaborator_user_id" = public.current_auth_uid()
            AND c."status" = 'accepted'
            AND c."can_edit" = true
            AND c."access_scope" = 'level'
            AND c."scope_target_id" = lv."id"
        )
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.can_edit_unit(p_unit_id TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM "curriculum_units" u
    WHERE u."id" = p_unit_id
      AND (
        public.can_edit_level(u."level_id")
        OR EXISTS (
          SELECT 1 FROM "curriculum_collaborators" c
          WHERE c."language_id" = u."language_id"
            AND c."collaborator_user_id" = public.current_auth_uid()
            AND c."status" = 'accepted'
            AND c."can_edit" = true
            AND c."access_scope" = 'unit'
            AND c."scope_target_id" = u."id"
        )
      )
  );
$$;

DROP POLICY IF EXISTS "units_insert" ON "curriculum_units";
CREATE POLICY "units_insert" ON "curriculum_units"
  FOR INSERT WITH CHECK (public.can_edit_level("level_id"));

DROP POLICY IF EXISTS "units_delete" ON "curriculum_units";
CREATE POLICY "units_delete" ON "curriculum_units"
  FOR DELETE USING (public.can_edit_level("level_id"));
