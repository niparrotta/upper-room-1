CREATE TABLE "sunday_sessions" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"church_name" text NOT NULL,
	"date" date NOT NULL,
	"message_title" text,
	"pastor_name" text,
	"notes" text,
	"summary" text,
	"themes" text,
	"weekly_action" text,
	"prayer" text,
	"ended_at" timestamp,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "sunday_saved_verses" (
	"id" serial PRIMARY KEY NOT NULL,
	"session_id" integer NOT NULL,
	"reference" text NOT NULL,
	"book" text NOT NULL,
	"chapter" integer NOT NULL,
	"verse_start" integer NOT NULL,
	"verse_end" integer,
	"text" text NOT NULL,
	"note" text,
	"tag" text,
	"saved_at" timestamp DEFAULT now()
);
