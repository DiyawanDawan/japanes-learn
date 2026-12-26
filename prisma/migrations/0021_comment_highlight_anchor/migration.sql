-- Migration Up: 0021_comment_highlight_anchor
-- Adds highlighted_text and source_url columns to curriculum_comments (ENH-01)
-- and updates notification triggers so action_href routes directly to source_url?commentId=<id>.
-- Safe & Idempotent.

ALTER TABLE "curriculum_comments"
  ADD COLUMN IF NOT EXISTS "highlighted_text" TEXT,
  ADD COLUMN IF NOT EXISTS "source_url" TEXT;

-- Helper to safely append commentId query param to a relative /admin URL
CREATE OR REPLACE FUNCTION public.fn_build_comment_href(p_source_url TEXT, p_lang_code TEXT, p_comment_id TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_base TEXT;
BEGIN
  v_base := NULLIF(TRIM(COALESCE(p_source_url, '')), '');
  IF v_base IS NOT NULL AND LEFT(v_base, 6) = '/admin' THEN
    IF POSITION('commentId=' IN v_base) > 0 THEN
      RETURN v_base;
    ELSIF POSITION('?' IN v_base) > 0 THEN
      RETURN v_base || '&commentId=' || p_comment_id;
    ELSE
      RETURN v_base || '?commentId=' || p_comment_id;
    END IF;
  END IF;

  RETURN '/admin?tab=comments&lang=' || COALESCE(p_lang_code, 'ja') || '&commentId=' || p_comment_id;
END;
$$;

-- Update comment created notification trigger to route directly to source_url?commentId=<id>
CREATE OR REPLACE FUNCTION public.fn_notify_comment_created()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_owner_id TEXT;
  v_lang_code TEXT;
  v_lang_name TEXT;
  v_author_name TEXT;
  v_href TEXT;
  v_type_label TEXT;
  v_snippet TEXT;
  v_collab RECORD;
BEGIN
  SELECT l."created_by", l."code", l."name"
  INTO v_owner_id, v_lang_code, v_lang_name
  FROM "languages" l
  WHERE l."id" = NEW."language_id";

  SELECT u."name" INTO v_author_name FROM "User" u WHERE u."id" = NEW."author_id";
  v_author_name := COALESCE(v_author_name, 'Guru');
  v_type_label := CASE NEW."comment_type"
    WHEN 'koreksi' THEN 'Koreksi'
    WHEN 'kesalahan' THEN 'Laporan Kesalahan'
    WHEN 'umum' THEN 'Catatan'
    ELSE 'Saran'
  END;
  v_snippet := LEFT(TRIM(NEW."content"), 140);
  IF NULLIF(TRIM(COALESCE(NEW."highlighted_text", '')), '') IS NOT NULL THEN
    v_snippet := '"' || LEFT(TRIM(NEW."highlighted_text"), 60) || '" — ' || LEFT(TRIM(NEW."content"), 100);
  END IF;
  v_href := public.fn_build_comment_href(NEW."source_url", v_lang_code, NEW."id");

  IF v_owner_id IS NOT NULL AND v_owner_id <> NEW."author_id" THEN
    INSERT INTO "notifications" (
      "id", "recipient_user_id", "actor_user_id", "type",
      "title", "message", "target_type", "target_id", "action_href"
    ) VALUES (
      'ntf_' || md5(random()::text || clock_timestamp()::text || v_owner_id),
      v_owner_id,
      NEW."author_id",
      'comment_created',
      v_type_label || ' baru pada ' || COALESCE(v_lang_name, 'Kurikulum'),
      v_author_name || ': ' || v_snippet,
      NEW."target_type",
      NEW."target_id",
      v_href
    );
  END IF;

  FOR v_collab IN
    SELECT DISTINCT c."collaborator_user_id" AS uid
    FROM "curriculum_collaborators" c
    WHERE c."language_id" = NEW."language_id"
      AND c."status" = 'accepted'
      AND c."collaborator_user_id" <> NEW."author_id"
      AND (v_owner_id IS NULL OR c."collaborator_user_id" <> v_owner_id)
      AND (
        c."access_scope" = 'full_language'
        OR (c."access_scope" = NEW."target_type" AND c."scope_target_id" = NEW."target_id")
      )
  LOOP
    INSERT INTO "notifications" (
      "id", "recipient_user_id", "actor_user_id", "type",
      "title", "message", "target_type", "target_id", "action_href"
    ) VALUES (
      'ntf_' || md5(random()::text || clock_timestamp()::text || v_collab.uid),
      v_collab.uid,
      NEW."author_id",
      'comment_created',
      v_type_label || ' baru pada ' || COALESCE(v_lang_name, 'Kurikulum'),
      v_author_name || ': ' || v_snippet,
      NEW."target_type",
      NEW."target_id",
      v_href
    );
  END LOOP;

  RETURN NEW;
END;
$$;

-- Update comment resolved notification trigger to route directly to source_url?commentId=<id>
CREATE OR REPLACE FUNCTION public.fn_notify_comment_resolved()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_resolver_name TEXT;
  v_lang_code TEXT;
  v_lang_name TEXT;
  v_href TEXT;
BEGIN
  IF OLD."status" <> 'resolved' AND NEW."status" = 'resolved' THEN
    IF NEW."resolved_by" IS DISTINCT FROM NEW."author_id" THEN
      SELECT u."name" INTO v_resolver_name FROM "User" u WHERE u."id" = NEW."resolved_by";
      SELECT l."code", l."name" INTO v_lang_code, v_lang_name FROM "languages" l WHERE l."id" = NEW."language_id";
      v_href := public.fn_build_comment_href(NEW."source_url", v_lang_code, NEW."id");

      INSERT INTO "notifications" (
        "id", "recipient_user_id", "actor_user_id", "type",
        "title", "message", "target_type", "target_id", "action_href"
      ) VALUES (
        'ntf_' || md5(random()::text || clock_timestamp()::text || NEW."author_id"),
        NEW."author_id",
        NEW."resolved_by",
        'comment_resolved',
        'Catatan Anda sudah diperbaiki',
        COALESCE(v_resolver_name, 'Pemilik materi') || ' menandai catatan Anda pada ' || COALESCE(v_lang_name, 'kurikulum') || ' sudah diperbaiki.',
        NEW."target_type",
        NEW."target_id",
        v_href
      );
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
