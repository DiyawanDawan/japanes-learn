CREATE TABLE IF NOT EXISTS "curriculum_comment_replies" (
  "id" TEXT NOT NULL,
  "comment_id" TEXT NOT NULL,
  "author_id" TEXT NOT NULL,
  "content" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "curriculum_comment_replies_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "curriculum_comment_replies_comment_id_fkey"
    FOREIGN KEY ("comment_id") REFERENCES "curriculum_comments"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "curriculum_comment_replies_author_id_fkey"
    FOREIGN KEY ("author_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "curriculum_comment_replies_comment_created_idx"
  ON "curriculum_comment_replies"("comment_id", "created_at");
CREATE INDEX IF NOT EXISTS "curriculum_comment_replies_author_created_idx"
  ON "curriculum_comment_replies"("author_id", "created_at");
