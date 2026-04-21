ALTER TABLE "sunday_sessions" ADD COLUMN IF NOT EXISTS "theme" text;
--> statement-breakpoint
ALTER TABLE "sunday_sessions" ADD COLUMN IF NOT EXISTS "key_verse_id" integer;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "sunday_user_preferences" (
        "id" serial PRIMARY KEY NOT NULL,
        "user_id" text NOT NULL UNIQUE,
        "default_church_name" text,
        "default_pastor_name" text,
        "updated_at" timestamp DEFAULT now()
);
