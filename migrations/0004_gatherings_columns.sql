ALTER TABLE "sunday_sessions" ADD COLUMN IF NOT EXISTS "category" varchar(64);
--> statement-breakpoint
ALTER TABLE "sunday_sessions" ADD COLUMN IF NOT EXISTS "group_name" varchar(256);
