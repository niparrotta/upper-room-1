import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "@shared/schema";

const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

export const pool = new Pool({ connectionString: process.env.DATABASE_URL });
export const db = drizzle(pool, { schema });

pool.query(`
  ALTER TABLE users DROP CONSTRAINT IF EXISTS users_email_unique;
  ALTER TABLE users DROP CONSTRAINT IF EXISTS users_email_key;
`).then(() => {
  console.log("[db] Email unique constraint removed (if existed)");
}).catch((err) => {
  console.error("[db] Failed to drop email constraint:", err);
});

pool.query(`
  ALTER TABLE scripture_questions ADD COLUMN IF NOT EXISTS verse_text TEXT;
`).then(() => {
  console.log("[db] scripture_questions.verse_text column ensured");
}).catch((err) => {
  console.error("[db] Failed to add verse_text column:", err);
});

pool.query(`
  CREATE TABLE IF NOT EXISTS audio_url_cache (
    id SERIAL PRIMARY KEY,
    book_id TEXT NOT NULL,
    chapter_id INTEGER NOT NULL,
    version_id TEXT NOT NULL,
    audio_url TEXT NOT NULL,
    cached_at TIMESTAMP NOT NULL DEFAULT NOW(),
    CONSTRAINT audio_url_cache_book_chapter_version_idx UNIQUE (book_id, chapter_id, version_id)
  );
`).then(() => {
  console.log("[db] audio_url_cache table ensured");
}).catch((err) => {
  console.error("[db] Failed to ensure audio_url_cache table:", err);
});
