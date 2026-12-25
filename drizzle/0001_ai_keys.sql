CREATE TABLE "ai_keys" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text,
	"service" text NOT NULL,
	"secret" text NOT NULL,
	"tail" text NOT NULL,
	"free" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ai_keys_owner" UNIQUE NULLS NOT DISTINCT("user_id","service")
);
--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "ai_choice" text;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "gemini_cents" integer DEFAULT 1000 NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "deepseek_cents" integer DEFAULT 1000 NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "mistral_cents" integer DEFAULT 1000 NOT NULL;--> statement-breakpoint
ALTER TABLE "usage" ADD COLUMN "own" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "ai_keys" ADD CONSTRAINT "ai_keys_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;