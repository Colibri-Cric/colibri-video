ALTER TABLE "videos" ADD COLUMN "done_at" timestamp with time zone;--> statement-breakpoint
UPDATE "videos" SET "done_at" = coalesce((SELECT max(u."created_at") FROM "usage" u WHERE u."video_id" = "videos"."id" AND u."kind" = 'runpod' AND u."detail"->>'status' = 'COMPLETED'), CASE WHEN "video_path" IS NOT NULL THEN "updated_at" END);
