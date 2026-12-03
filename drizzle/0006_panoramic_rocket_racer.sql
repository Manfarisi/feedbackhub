CREATE TYPE "public"."feedback_source" AS ENUM('app', 'widget');--> statement-breakpoint
CREATE TABLE "rate_limits" (
	"key" text NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "rate_limits_key_window_start_pk" PRIMARY KEY("key","window_start")
);
--> statement-breakpoint
ALTER TABLE "feedback_posts" ADD COLUMN "source" "feedback_source" DEFAULT 'app' NOT NULL;--> statement-breakpoint
ALTER TABLE "feedback_posts" ADD COLUMN "submitter_name" text;--> statement-breakpoint
ALTER TABLE "feedback_posts" ADD COLUMN "submitter_email" text;--> statement-breakpoint
ALTER TABLE "workspaces" ADD COLUMN "widget_enabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "workspaces" ADD COLUMN "widget_public_key" text;--> statement-breakpoint
ALTER TABLE "workspaces" ADD COLUMN "widget_allowed_origins" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "workspaces" ADD CONSTRAINT "workspaces_widget_public_key_unique" UNIQUE("widget_public_key");