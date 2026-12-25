ALTER TABLE "voices" ADD COLUMN "ext" text DEFAULT 'mp3' NOT NULL;--> statement-breakpoint
ALTER TABLE "voices" ADD COLUMN "added_by" text;--> statement-breakpoint
ALTER TABLE "voices" ADD COLUMN "created_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "voices" ADD CONSTRAINT "voices_added_by_user_id_fk" FOREIGN KEY ("added_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;