-- Migration Up: 0018_rbac_collaboration_notifications
-- Implements 3-role RBAC (student, teacher, super_admin), curriculum ownership (created_by),
-- collaborator invitations (pending/accepted/rejected), curriculum comments,
-- non-realtime notifications with PostgreSQL triggers, and strict Row Level Security (RLS).
-- Safe & Idempotent.

-- ============================================================================
-- 1. Migrate UserRole enum safely to ('student', 'teacher', 'super_admin')
-- ============================================================================
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'UserRole' AND e.enumlabel = 'USER'
  ) THEN
    ALTER TYPE "UserRole" RENAME VALUE 'USER' TO 'student';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'UserRole' AND e.enumlabel = 'SUPER_ADMIN'
  ) THEN
    ALTER TYPE "UserRole" RENAME VALUE 'SUPER_ADMIN' TO 'super_admin';
  END IF;
END $$;

ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'teacher';

ALTER TABLE "User"
  ALTER COLUMN "role" SET DEFAULT 'student'::"UserRole";

-- Trigger: enforce default role 'student' on every new User row when role is NULL
CREATE OR REPLACE FUNCTION public.fn_ensure_default_student_role()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW."role" IS NULL THEN
    NEW."role" := 'student'::"UserRole";
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_ensure_default_student_role ON "User";
CREATE TRIGGER trg_ensure_default_student_role
BEFORE INSERT ON "User"
FOR EACH ROW
EXECUTE FUNCTION public.fn_ensure_default_student_role();

-- Optional profiles compatibility view (read-only mirror of "User" if no profiles table exists)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'profiles' AND table_type = 'BASE TABLE'
  ) THEN
    EXECUTE $v$
      CREATE OR REPLACE VIEW public.profiles
      WITH (security_invoker = true) AS
      SELECT
        u."id",
        u."name",
        u."email",
        u."role"::TEXT AS "role",
        u."isVerified" AS "is_verified",
        u."createdAt" AS "created_at",
        u."updatedAt" AS "updated_at"
      FROM "User" u
    $v$;
  END IF;
END $$;

-- ============================================================================
-- 2. Add created_by ownership column to languages & curriculum hierarchy tables
-- ============================================================================
ALTER TABLE "languages"
  ADD COLUMN IF NOT EXISTS "created_by" TEXT REFERENCES "User"("id") ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS "languages_created_by_idx" ON "languages"("created_by");

ALTER TABLE "language_levels"
  ADD COLUMN IF NOT EXISTS "created_by" TEXT REFERENCES "User"("id") ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS "language_levels_created_by_idx" ON "language_levels"("created_by");

ALTER TABLE "curriculum_units"
  ADD COLUMN IF NOT EXISTS "created_by" TEXT REFERENCES "User"("id") ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS "curriculum_units_created_by_idx" ON "curriculum_units"("created_by");

ALTER TABLE "unit_sections"
  ADD COLUMN IF NOT EXISTS "created_by" TEXT REFERENCES "User"("id") ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS "unit_sections_created_by_idx" ON "unit_sections"("created_by");

ALTER TABLE "section_topics"
  ADD COLUMN IF NOT EXISTS "created_by" TEXT REFERENCES "User"("id") ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS "section_topics_created_by_idx" ON "section_topics"("created_by");

ALTER TABLE "topic_materials"
  ADD COLUMN IF NOT EXISTS "created_by" TEXT REFERENCES "User"("id") ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS "topic_materials_created_by_idx" ON "topic_materials"("created_by");

-- Safe backfill: assign existing curriculum rows without created_by to the first super_admin
DO $$
DECLARE
  v_admin_id TEXT;
BEGIN
  SELECT "id" INTO v_admin_id
  FROM "User"
  WHERE "role"::TEXT = 'super_admin'
  ORDER BY "createdAt" ASC
  LIMIT 1;

  IF v_admin_id IS NOT NULL THEN
    UPDATE "languages" SET "created_by" = v_admin_id WHERE "created_by" IS NULL;
    UPDATE "language_levels" SET "created_by" = v_admin_id WHERE "created_by" IS NULL;
    UPDATE "curriculum_units" SET "created_by" = v_admin_id WHERE "created_by" IS NULL;
    UPDATE "unit_sections" SET "created_by" = v_admin_id WHERE "created_by" IS NULL;
    UPDATE "section_topics" SET "created_by" = v_admin_id WHERE "created_by" IS NULL;
    UPDATE "topic_materials" SET "created_by" = v_admin_id WHERE "created_by" IS NULL;
  END IF;
END $$;

-- ============================================================================
-- 3. Create curriculum_collaborators table
-- ============================================================================
CREATE TABLE IF NOT EXISTS "curriculum_collaborators" (
  "id"                   TEXT NOT NULL,
  "language_id"          TEXT NOT NULL,
  "owner_id"             TEXT NOT NULL,
  "collaborator_user_id" TEXT NOT NULL,
  "access_scope"         TEXT NOT NULL DEFAULT 'unit',
  "scope_target_id"      TEXT,
  "can_edit"             BOOLEAN NOT NULL DEFAULT true,
  "invited_by"           TEXT NOT NULL,
  "status"               TEXT NOT NULL DEFAULT 'pending',
  "created_at"           TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at"           TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "curriculum_collaborators_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "curriculum_collaborators_language_id_fkey"
    FOREIGN KEY ("language_id") REFERENCES "languages"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "curriculum_collaborators_owner_id_fkey"
    FOREIGN KEY ("owner_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "curriculum_collaborators_collaborator_user_id_fkey"
    FOREIGN KEY ("collaborator_user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "curriculum_collaborators_invited_by_fkey"
    FOREIGN KEY ("invited_by") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "curriculum_collaborators_scope_chk"
    CHECK ("access_scope" IN ('full_language', 'unit', 'section', 'topic')),
  CONSTRAINT "curriculum_collaborators_status_chk"
    CHECK ("status" IN ('pending', 'accepted', 'rejected'))
);

CREATE UNIQUE INDEX IF NOT EXISTS "curriculum_collaborators_unique_scope_idx"
  ON "curriculum_collaborators"("language_id", "collaborator_user_id", "access_scope", COALESCE("scope_target_id", '__ALL__'));
CREATE INDEX IF NOT EXISTS "curriculum_collaborators_user_status_idx"
  ON "curriculum_collaborators"("collaborator_user_id", "status", "language_id");
CREATE INDEX IF NOT EXISTS "curriculum_collaborators_owner_lang_idx"
  ON "curriculum_collaborators"("owner_id", "language_id");

-- ============================================================================
-- 4. Create curriculum_comments table
-- ============================================================================
CREATE TABLE IF NOT EXISTS "curriculum_comments" (
  "id"           TEXT NOT NULL,
  "language_id"  TEXT NOT NULL,
  "target_type"  TEXT NOT NULL,
  "target_id"    TEXT NOT NULL,
  "author_id"    TEXT NOT NULL,
  "comment_type" TEXT NOT NULL DEFAULT 'saran',
  "content"      TEXT NOT NULL,
  "status"       TEXT NOT NULL DEFAULT 'open',
  "resolved_by"  TEXT,
  "resolved_at"  TIMESTAMP(3),
  "created_at"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "curriculum_comments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "curriculum_comments_language_id_fkey"
    FOREIGN KEY ("language_id") REFERENCES "languages"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "curriculum_comments_author_id_fkey"
    FOREIGN KEY ("author_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "curriculum_comments_resolved_by_fkey"
    FOREIGN KEY ("resolved_by") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "curriculum_comments_target_type_chk"
    CHECK ("target_type" IN ('language', 'unit', 'section', 'topic', 'material')),
  CONSTRAINT "curriculum_comments_type_chk"
    CHECK ("comment_type" IN ('saran', 'koreksi', 'kesalahan', 'umum')),
  CONSTRAINT "curriculum_comments_status_chk"
    CHECK ("status" IN ('open', 'resolved'))
);

CREATE INDEX IF NOT EXISTS "curriculum_comments_lang_status_idx"
  ON "curriculum_comments"("language_id", "status", "created_at" DESC);
CREATE INDEX IF NOT EXISTS "curriculum_comments_target_idx"
  ON "curriculum_comments"("target_type", "target_id");
CREATE INDEX IF NOT EXISTS "curriculum_comments_author_status_idx"
  ON "curriculum_comments"("author_id", "status");

-- ============================================================================
-- 5. Create notifications table (Non-Realtime)
-- ============================================================================
CREATE TABLE IF NOT EXISTS "notifications" (
  "id"                TEXT NOT NULL,
  "recipient_user_id" TEXT NOT NULL,
  "actor_user_id"     TEXT,
  "type"              TEXT NOT NULL,
  "title"             TEXT NOT NULL,
  "message"           TEXT NOT NULL,
  "target_type"       TEXT,
  "target_id"         TEXT,
  "action_href"       TEXT,
  "is_read"           BOOLEAN NOT NULL DEFAULT false,
  "read_at"           TIMESTAMP(3),
  "created_at"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "notifications_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "notifications_recipient_user_id_fkey"
    FOREIGN KEY ("recipient_user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "notifications_actor_user_id_fkey"
    FOREIGN KEY ("actor_user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "notifications_type_chk"
    CHECK ("type" IN ('comment_created', 'comment_resolved', 'collaborator_invited', 'collaborator_updated'))
);

CREATE INDEX IF NOT EXISTS "notifications_recipient_unread_idx"
  ON "notifications"("recipient_user_id", "is_read", "created_at" DESC);

-- ============================================================================
-- 6. Automatic Notification Triggers (Non-Realtime, SECURITY DEFINER)
-- ============================================================================

-- 6A. New comment -> notify Owner & relevant accepted collaborators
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
  v_href := '/admin?tab=comments&lang=' || COALESCE(v_lang_code, 'ja') || '&commentId=' || NEW."id";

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

DROP TRIGGER IF EXISTS trg_notify_comment_created ON "curriculum_comments";
CREATE TRIGGER trg_notify_comment_created
AFTER INSERT ON "curriculum_comments"
FOR EACH ROW
EXECUTE FUNCTION public.fn_notify_comment_created();

-- 6B. Comment marked resolved -> notify comment author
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
BEGIN
  IF OLD."status" <> 'resolved' AND NEW."status" = 'resolved' THEN
    IF NEW."resolved_by" IS DISTINCT FROM NEW."author_id" THEN
      SELECT u."name" INTO v_resolver_name FROM "User" u WHERE u."id" = NEW."resolved_by";
      SELECT l."code", l."name" INTO v_lang_code, v_lang_name FROM "languages" l WHERE l."id" = NEW."language_id";

      INSERT INTO "notifications" (
        "id", "recipient_user_id", "actor_user_id", "type",
        "title", "message", "target_type", "target_id", "action_href"
      ) VALUES (
        'ntf_' || md5(random()::text || clock_timestamp()::text || NEW."author_id"),
        NEW."author_id",
        NEW."resolved_by",
        'comment_resolved',
        'Masukan Anda ditandai Selesai',
        COALESCE(v_resolver_name, 'Pemilik bahasa') || ' menandai masukan Anda pada ' || COALESCE(v_lang_name, 'kurikulum') || ' sebagai selesai.',
        NEW."target_type",
        NEW."target_id",
        '/admin?tab=comments&lang=' || COALESCE(v_lang_code, 'ja') || '&commentId=' || NEW."id"
      );
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_comment_resolved ON "curriculum_comments";
CREATE TRIGGER trg_notify_comment_resolved
AFTER UPDATE ON "curriculum_comments"
FOR EACH ROW
EXECUTE FUNCTION public.fn_notify_comment_resolved();

-- 6C. Collaborator invited -> notify invited teacher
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

DROP TRIGGER IF EXISTS trg_notify_collaborator_invited ON "curriculum_collaborators";
CREATE TRIGGER trg_notify_collaborator_invited
AFTER INSERT ON "curriculum_collaborators"
FOR EACH ROW
EXECUTE FUNCTION public.fn_notify_collaborator_invited();

-- 6D. Collaborator accepted/rejected or scope updated -> notify counterparty
CREATE OR REPLACE FUNCTION public.fn_notify_collaborator_updated()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_collab_name TEXT;
  v_owner_name TEXT;
  v_lang_code TEXT;
  v_lang_name TEXT;
BEGIN
  SELECT l."code", l."name" INTO v_lang_code, v_lang_name FROM "languages" l WHERE l."id" = NEW."language_id";

  IF OLD."status" = 'pending' AND NEW."status" IN ('accepted', 'rejected') THEN
    SELECT u."name" INTO v_collab_name FROM "User" u WHERE u."id" = NEW."collaborator_user_id";
    INSERT INTO "notifications" (
      "id", "recipient_user_id", "actor_user_id", "type",
      "title", "message", "target_type", "target_id", "action_href"
    ) VALUES (
      'ntf_' || md5(random()::text || clock_timestamp()::text || NEW."owner_id"),
      NEW."owner_id",
      NEW."collaborator_user_id",
      'collaborator_updated',
      CASE WHEN NEW."status" = 'accepted' THEN 'Undangan kolaborasi diterima' ELSE 'Undangan kolaborasi ditolak' END,
      COALESCE(v_collab_name, 'Guru') || CASE WHEN NEW."status" = 'accepted' THEN ' menerima' ELSE ' menolak' END || ' undangan kolaborasi pada ' || COALESCE(v_lang_name, 'kurikulum') || '.',
      'collaborator',
      NEW."id",
      '/admin?tab=collaborators&lang=' || COALESCE(v_lang_code, 'ja')
    );
  ELSIF OLD."access_scope" IS DISTINCT FROM NEW."access_scope"
     OR OLD."scope_target_id" IS DISTINCT FROM NEW."scope_target_id"
     OR OLD."can_edit" IS DISTINCT FROM NEW."can_edit" THEN
    SELECT u."name" INTO v_owner_name FROM "User" u WHERE u."id" = NEW."owner_id";
    INSERT INTO "notifications" (
      "id", "recipient_user_id", "actor_user_id", "type",
      "title", "message", "target_type", "target_id", "action_href"
    ) VALUES (
      'ntf_' || md5(random()::text || clock_timestamp()::text || NEW."collaborator_user_id"),
      NEW."collaborator_user_id",
      NEW."owner_id",
      'collaborator_updated',
      'Cakupan akses kolaborasi diperbarui',
      COALESCE(v_owner_name, 'Pemilik bahasa') || ' memperbarui cakupan akses Anda pada ' || COALESCE(v_lang_name, 'kurikulum') || '.',
      'collaborator',
      NEW."id",
      '/admin?tab=collaborators&lang=' || COALESCE(v_lang_code, 'ja')
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_collaborator_updated ON "curriculum_collaborators";
CREATE TRIGGER trg_notify_collaborator_updated
AFTER UPDATE ON "curriculum_collaborators"
FOR EACH ROW
EXECUTE FUNCTION public.fn_notify_collaborator_updated();

-- ============================================================================
-- 7. Helper SQL Functions & Strict Row Level Security (RLS)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.current_auth_uid()
RETURNS TEXT
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '');
$$;

CREATE OR REPLACE FUNCTION public.current_app_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT u."role"::TEXT FROM "User" u WHERE u."id" = public.current_auth_uid() LIMIT 1),
    'student'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.current_app_role() = 'super_admin';
$$;

CREATE OR REPLACE FUNCTION public.can_edit_language(p_language_id TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    public.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM "languages" l
      WHERE l."id" = p_language_id
        AND l."created_by" = public.current_auth_uid()
    )
    OR EXISTS (
      SELECT 1 FROM "curriculum_collaborators" c
      WHERE c."language_id" = p_language_id
        AND c."collaborator_user_id" = public.current_auth_uid()
        AND c."status" = 'accepted'
        AND c."can_edit" = true
        AND c."access_scope" = 'full_language'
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
        public.can_edit_language(u."language_id")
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

CREATE OR REPLACE FUNCTION public.can_edit_section(p_section_id TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM "unit_sections" s
    WHERE s."id" = p_section_id
      AND (
        public.can_edit_unit(s."unit_id")
        OR EXISTS (
          SELECT 1 FROM "curriculum_collaborators" c
          WHERE c."language_id" = s."language_id"
            AND c."collaborator_user_id" = public.current_auth_uid()
            AND c."status" = 'accepted'
            AND c."can_edit" = true
            AND c."access_scope" = 'section'
            AND c."scope_target_id" = s."id"
        )
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.can_edit_topic(p_topic_id TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM "section_topics" t
    WHERE t."id" = p_topic_id
      AND (
        public.can_edit_section(t."section_id")
        OR EXISTS (
          SELECT 1 FROM "curriculum_collaborators" c
          WHERE c."language_id" = t."language_id"
            AND c."collaborator_user_id" = public.current_auth_uid()
            AND c."status" = 'accepted'
            AND c."can_edit" = true
            AND c."access_scope" = 'topic'
            AND c."scope_target_id" = t."id"
        )
      )
  );
$$;

-- Enable RLS on all application & new RBAC tables
ALTER TABLE "languages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "language_levels" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "curriculum_units" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "unit_sections" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "section_topics" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "topic_materials" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "material_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LearningSection" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LearningUnit" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LearningUnitItem" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "user_language_progress" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "user_topic_progress" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "level_exams" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "user_level_exam_attempts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "quest_templates" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "user_quest_progress" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "curriculum_collaborators" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "curriculum_comments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "notifications" ENABLE ROW LEVEL SECURITY;

-- Student progress tables: strictly own rows (user_id = current_auth_uid()) or super_admin
DROP POLICY IF EXISTS "progress_own_read" ON "PlayerProgress";
CREATE POLICY "progress_own_read" ON "PlayerProgress"
  FOR SELECT USING ("userId" = public.current_auth_uid() OR public.is_super_admin());
DROP POLICY IF EXISTS "progress_own_write" ON "PlayerProgress";
CREATE POLICY "progress_own_write" ON "PlayerProgress"
  FOR ALL USING ("userId" = public.current_auth_uid() OR public.is_super_admin())
  WITH CHECK ("userId" = public.current_auth_uid() OR public.is_super_admin());

DROP POLICY IF EXISTS "lang_progress_own_all" ON "user_language_progress";
CREATE POLICY "lang_progress_own_all" ON "user_language_progress"
  FOR ALL USING ("userId" = public.current_auth_uid() OR public.is_super_admin())
  WITH CHECK ("userId" = public.current_auth_uid() OR public.is_super_admin());

DROP POLICY IF EXISTS "study_log_own_all" ON "StudyLog";
CREATE POLICY "study_log_own_all" ON "StudyLog"
  FOR ALL USING ("userId" = public.current_auth_uid() OR public.is_super_admin())
  WITH CHECK ("userId" = public.current_auth_uid() OR public.is_super_admin());

DROP POLICY IF EXISTS "topic_progress_own_all" ON "user_topic_progress";
CREATE POLICY "topic_progress_own_all" ON "user_topic_progress"
  FOR ALL USING ("user_id" = public.current_auth_uid() OR public.is_super_admin())
  WITH CHECK ("user_id" = public.current_auth_uid() OR public.is_super_admin());

DROP POLICY IF EXISTS "exam_attempts_own_all" ON "user_level_exam_attempts";
CREATE POLICY "exam_attempts_own_all" ON "user_level_exam_attempts"
  FOR ALL USING ("user_id" = public.current_auth_uid() OR public.is_super_admin())
  WITH CHECK ("user_id" = public.current_auth_uid() OR public.is_super_admin());

DROP POLICY IF EXISTS "quest_progress_own_all" ON "user_quest_progress";
CREATE POLICY "quest_progress_own_all" ON "user_quest_progress"
  FOR ALL USING ("userId" = public.current_auth_uid() OR public.is_super_admin())
  WITH CHECK ("userId" = public.current_auth_uid() OR public.is_super_admin());

-- Languages policies
DROP POLICY IF EXISTS "languages_select" ON "languages";
CREATE POLICY "languages_select" ON "languages"
  FOR SELECT USING ("is_active" = true OR public.current_app_role() IN ('teacher', 'super_admin'));

DROP POLICY IF EXISTS "languages_insert" ON "languages";
CREATE POLICY "languages_insert" ON "languages"
  FOR INSERT WITH CHECK (
    public.current_app_role() IN ('teacher', 'super_admin')
    AND ("created_by" = public.current_auth_uid() OR public.is_super_admin())
  );

DROP POLICY IF EXISTS "languages_update" ON "languages";
CREATE POLICY "languages_update" ON "languages"
  FOR UPDATE USING (public.can_edit_language("id"))
  WITH CHECK (public.can_edit_language("id"));

DROP POLICY IF EXISTS "languages_delete" ON "languages";
CREATE POLICY "languages_delete" ON "languages"
  FOR DELETE USING (
    public.is_super_admin() OR "created_by" = public.current_auth_uid()
  );

-- Language Levels policies
DROP POLICY IF EXISTS "levels_select" ON "language_levels";
CREATE POLICY "levels_select" ON "language_levels"
  FOR SELECT USING ("is_active" = true OR public.current_app_role() IN ('teacher', 'super_admin'));
DROP POLICY IF EXISTS "levels_write" ON "language_levels";
CREATE POLICY "levels_write" ON "language_levels"
  FOR ALL USING (public.can_edit_language("language_id"))
  WITH CHECK (public.can_edit_language("language_id"));

-- Curriculum Units policies
DROP POLICY IF EXISTS "units_select" ON "curriculum_units";
CREATE POLICY "units_select" ON "curriculum_units"
  FOR SELECT USING ("is_active" = true OR public.current_app_role() IN ('teacher', 'super_admin'));
DROP POLICY IF EXISTS "units_insert" ON "curriculum_units";
CREATE POLICY "units_insert" ON "curriculum_units"
  FOR INSERT WITH CHECK (public.can_edit_language("language_id"));
DROP POLICY IF EXISTS "units_update" ON "curriculum_units";
CREATE POLICY "units_update" ON "curriculum_units"
  FOR UPDATE USING (public.can_edit_unit("id"))
  WITH CHECK (public.can_edit_unit("id"));
DROP POLICY IF EXISTS "units_delete" ON "curriculum_units";
CREATE POLICY "units_delete" ON "curriculum_units"
  FOR DELETE USING (public.can_edit_language("language_id"));

-- Unit Sections policies
DROP POLICY IF EXISTS "sections_select" ON "unit_sections";
CREATE POLICY "sections_select" ON "unit_sections"
  FOR SELECT USING ("is_active" = true OR public.current_app_role() IN ('teacher', 'super_admin'));
DROP POLICY IF EXISTS "sections_insert" ON "unit_sections";
CREATE POLICY "sections_insert" ON "unit_sections"
  FOR INSERT WITH CHECK (public.can_edit_unit("unit_id"));
DROP POLICY IF EXISTS "sections_update" ON "unit_sections";
CREATE POLICY "sections_update" ON "unit_sections"
  FOR UPDATE USING (public.can_edit_section("id"))
  WITH CHECK (public.can_edit_section("id"));
DROP POLICY IF EXISTS "sections_delete" ON "unit_sections";
CREATE POLICY "sections_delete" ON "unit_sections"
  FOR DELETE USING (public.can_edit_unit("unit_id"));

-- Section Topics policies
DROP POLICY IF EXISTS "topics_select" ON "section_topics";
CREATE POLICY "topics_select" ON "section_topics"
  FOR SELECT USING ("is_active" = true OR public.current_app_role() IN ('teacher', 'super_admin'));
DROP POLICY IF EXISTS "topics_insert" ON "section_topics";
CREATE POLICY "topics_insert" ON "section_topics"
  FOR INSERT WITH CHECK (public.can_edit_section("section_id"));
DROP POLICY IF EXISTS "topics_update" ON "section_topics";
CREATE POLICY "topics_update" ON "section_topics"
  FOR UPDATE USING (public.can_edit_topic("id"))
  WITH CHECK (public.can_edit_topic("id"));
DROP POLICY IF EXISTS "topics_delete" ON "section_topics";
CREATE POLICY "topics_delete" ON "section_topics"
  FOR DELETE USING (public.can_edit_section("section_id"));

-- Topic Materials policies
DROP POLICY IF EXISTS "materials_select" ON "topic_materials";
CREATE POLICY "materials_select" ON "topic_materials"
  FOR SELECT USING ("is_active" = true OR public.current_app_role() IN ('teacher', 'super_admin'));
DROP POLICY IF EXISTS "materials_write" ON "topic_materials";
CREATE POLICY "materials_write" ON "topic_materials"
  FOR ALL USING (public.can_edit_topic("topic_id"))
  WITH CHECK (public.can_edit_topic("topic_id"));

-- Collaborators policies (blocked for students)
DROP POLICY IF EXISTS "collaborators_select" ON "curriculum_collaborators";
CREATE POLICY "collaborators_select" ON "curriculum_collaborators"
  FOR SELECT USING (
    public.current_app_role() IN ('teacher', 'super_admin')
    AND (
      public.is_super_admin()
      OR "owner_id" = public.current_auth_uid()
      OR "collaborator_user_id" = public.current_auth_uid()
    )
  );

DROP POLICY IF EXISTS "collaborators_insert" ON "curriculum_collaborators";
CREATE POLICY "collaborators_insert" ON "curriculum_collaborators"
  FOR INSERT WITH CHECK (
    public.is_super_admin()
    OR (
      public.current_app_role() = 'teacher'
      AND "owner_id" = public.current_auth_uid()
      AND EXISTS (
        SELECT 1 FROM "languages" l
        WHERE l."id" = "language_id" AND l."created_by" = public.current_auth_uid()
      )
    )
  );

DROP POLICY IF EXISTS "collaborators_update" ON "curriculum_collaborators";
CREATE POLICY "collaborators_update" ON "curriculum_collaborators"
  FOR UPDATE USING (
    public.is_super_admin()
    OR "owner_id" = public.current_auth_uid()
    OR "collaborator_user_id" = public.current_auth_uid()
  )
  WITH CHECK (
    public.is_super_admin()
    OR "owner_id" = public.current_auth_uid()
    OR "collaborator_user_id" = public.current_auth_uid()
  );

DROP POLICY IF EXISTS "collaborators_delete" ON "curriculum_collaborators";
CREATE POLICY "collaborators_delete" ON "curriculum_collaborators"
  FOR DELETE USING (
    public.is_super_admin()
    OR "owner_id" = public.current_auth_uid()
    OR "collaborator_user_id" = public.current_auth_uid()
  );

-- Comments policies (blocked for students)
DROP POLICY IF EXISTS "comments_select" ON "curriculum_comments";
CREATE POLICY "comments_select" ON "curriculum_comments"
  FOR SELECT USING (public.current_app_role() IN ('teacher', 'super_admin'));

DROP POLICY IF EXISTS "comments_insert" ON "curriculum_comments";
CREATE POLICY "comments_insert" ON "curriculum_comments"
  FOR INSERT WITH CHECK (
    public.current_app_role() IN ('teacher', 'super_admin')
    AND "author_id" = public.current_auth_uid()
  );

DROP POLICY IF EXISTS "comments_update" ON "curriculum_comments";
CREATE POLICY "comments_update" ON "curriculum_comments"
  FOR UPDATE USING (
    public.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM "languages" l
      WHERE l."id" = "language_id" AND l."created_by" = public.current_auth_uid()
    )
    OR ("author_id" = public.current_auth_uid() AND "status" = 'open')
  );

DROP POLICY IF EXISTS "comments_delete" ON "curriculum_comments";
CREATE POLICY "comments_delete" ON "curriculum_comments"
  FOR DELETE USING (
    public.is_super_admin()
    OR ("author_id" = public.current_auth_uid() AND "status" = 'open')
  );

-- Notifications policies (strictly own recipient rows, blocked for students)
DROP POLICY IF EXISTS "notifications_select_own" ON "notifications";
CREATE POLICY "notifications_select_own" ON "notifications"
  FOR SELECT USING (
    public.current_app_role() IN ('teacher', 'super_admin')
    AND "recipient_user_id" = public.current_auth_uid()
  );

DROP POLICY IF EXISTS "notifications_update_own" ON "notifications";
CREATE POLICY "notifications_update_own" ON "notifications"
  FOR UPDATE USING (
    public.current_app_role() IN ('teacher', 'super_admin')
    AND "recipient_user_id" = public.current_auth_uid()
  )
  WITH CHECK (
    public.current_app_role() IN ('teacher', 'super_admin')
    AND "recipient_user_id" = public.current_auth_uid()
  );

DROP POLICY IF EXISTS "notifications_delete_own" ON "notifications";
CREATE POLICY "notifications_delete_own" ON "notifications"
  FOR DELETE USING (
    "recipient_user_id" = public.current_auth_uid() OR public.is_super_admin()
  );
