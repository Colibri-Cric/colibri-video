ALTER TABLE "user" ADD COLUMN "team_keys" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "invites" ADD COLUMN "team_keys" boolean DEFAULT false NOT NULL;--> statement-breakpoint
UPDATE "user" SET "team_keys" = true WHERE "role" = 'admin';
