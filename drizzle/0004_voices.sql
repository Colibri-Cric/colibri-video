CREATE TABLE "voice_files" (
	"voice_id" text NOT NULL,
	"path" text NOT NULL,
	"data" "bytea" NOT NULL,
	CONSTRAINT "voice_files_voice_id_path_pk" PRIMARY KEY("voice_id","path")
);
--> statement-breakpoint
CREATE TABLE "voices" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"woman" boolean NOT NULL,
	"fr" text NOT NULL,
	"en" text NOT NULL,
	"langs" jsonb NOT NULL,
	"credit" text,
	"rank" integer DEFAULT 100 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "voice_files" ADD CONSTRAINT "voice_files_voice_id_voices_id_fk" FOREIGN KEY ("voice_id") REFERENCES "public"."voices"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
INSERT INTO "voices" ("id","name","woman","fr","en","langs","credit","rank") VALUES
('essomba','Essomba',false,'Cameroun','Cameroon','["fr","en"]',NULL,1),
('ngono','Ngono',true,'Cameroun','Cameroon','["fr","en"]',NULL,2),
('fotso','Fotso',false,'Cameroun','Cameroon','["fr","en"]',NULL,3),
('nadege','Nadège',true,'Cameroun','Cameroon','["fr"]',NULL,4),
('tunde','Tunde',false,'Nigeria','Nigeria','["fr","en"]','WAXAL (Google), CC BY-SA 4.0',5),
('amara','Amara',true,'Nigeria','Nigeria','["fr","en"]','WAXAL (Google), CC BY-SA 4.0',6),
('kouadio','Kouadio',false,'Côte d’Ivoire','Ivory Coast','["fr"]','WAXAL (Google), CC BY 4.0',7),
('aya','Aya',true,'Côte d’Ivoire','Ivory Coast','["fr"]','WAXAL (Google), CC BY 4.0',8),
('ondo','Ondo',false,'Gabon','Gabon','["fr"]',NULL,9),
('kabongo','Kabongo',false,'RD Congo','DR Congo','["fr"]',NULL,10),
('mahamat','Mahamat',false,'Tchad','Chad','["fr"]',NULL,11),
('loic','Loïc',false,'Martinique','Martinique','["fr"]',NULL,12),
('solene','Solène',true,'Guadeloupe','Guadeloupe','["fr"]',NULL,13),
('ludovic','Ludovic',false,'La Réunion','Réunion','["fr"]',NULL,14),
('gaetan','Gaëtan',false,'Guyane','French Guiana','["fr"]',NULL,15);
