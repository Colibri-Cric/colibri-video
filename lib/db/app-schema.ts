import { pgTable, text, integer, bigint, boolean, timestamp, jsonb, index, unique, primaryKey, customType } from "drizzle-orm/pg-core";
import { user } from "./auth-schema";
import type { Lang, Script, Source, Timing } from "../script";

const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());
const at = (n: string) => timestamp(n, { withTimezone: true });

export const invites = pgTable("invites", {
  id: id(), // the secret part of the link is stored hashed
  tokenHash: text("token_hash").notNull().unique(),
  email: text("email").notNull(),
  name: text("name").notNull().default(""),
  teamKeys: boolean("team_keys").notNull().default(false),
  role: text("role").notNull().default("member"),
  expiresAt: at("expires_at").notNull(),
  usedAt: at("used_at"),
});

export const settings = pgTable("settings", {
  id: integer("id").primaryKey().default(1),
  provider: text("provider").notNull().default("anthropic"),
  anthropicCents: integer("anthropic_cents").notNull().default(1000),
  openaiCents: integer("openai_cents").notNull().default(1000),
  geminiCents: integer("gemini_cents").notNull().default(1000),
  deepseekCents: integer("deepseek_cents").notNull().default(1000),
  mistralCents: integer("mistral_cents").notNull().default(1000),
  runpodCents: integer("runpod_cents").notNull().default(500),
  keepDays: integer("keep_days").notNull().default(14),
});

/* encrypted, see lib/keys.ts; no user = shared by the team */
export const aiKeys = pgTable("ai_keys", {
  id: id(),
  userId: text("user_id").references(() => user.id, { onDelete: "cascade" }),
  service: text("service").notNull(),
  secret: text("secret").notNull(),
  tail: text("tail").notNull(),
  free: boolean("free").notNull().default(false),
  createdAt: at("created_at").notNull().defaultNow(),
}, t => [unique("ai_keys_owner").on(t.userId, t.service).nullsNotDistinct()]);

export const brands = pgTable("brands", {
  id: id(),
  name: text("name").notNull(),
  color: text("color").notNull().default("#1f6feb"),
  logoPath: text("logo_path"),
  createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: at("created_at").notNull().defaultNow(),
});

export const videos = pgTable("videos", {
  id: id(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  brandId: text("brand_id").references(() => brands.id, { onDelete: "set null" }),
  /* new → researching → review → queued → rendering → done, or failed */
  status: text("status").notNull().default("new"),
  step: text("step").notNull().default(""),
  progress: integer("progress").notNull().default(0),
  error: text("error"),
  domain: text("domain").notNull(),
  title: text("title").notNull(),
  audience: text("audience").notNull(),
  lang: text("lang").notNull(),
  voice: text("voice").notNull(),
  seconds: integer("seconds").notNull(),
  /* reading speed in percent: 90, 100 or 110 */
  speed: integer("speed").notNull().default(100),
  details: text("details").notNull().default(""),
  provider: text("provider").notNull(),
  script: jsonb("script").$type<Script>(),
  sources: jsonb("sources").$type<Source[]>().notNull().default([]),
  /* voice-over already produced, reused when a sentence has not changed */
  timing: jsonb("timing").$type<Record<string, Timing>>().notNull().default({}),
  jobId: text("job_id"),
  usageId: text("usage_id"),
  pendingPath: text("pending_path"),
  videoPath: text("video_path"),
  duration: integer("duration"),
  /* last time the video was finished; kept when its file is deleted */
  doneAt: at("done_at"),
  expiresAt: at("expires_at"),
  downloadedAt: at("downloaded_at"),
  createdAt: at("created_at").notNull().defaultNow(),
  updatedAt: at("updated_at").notNull().defaultNow().$onUpdate(() => new Date()),
}, t => [index("videos_user").on(t.userId, t.createdAt)]);

export const images = pgTable("images", {
  id: id(),
  videoId: text("video_id").notNull().references(() => videos.id, { onDelete: "cascade" }),
  path: text("path").notNull(),
  credit: text("credit").notNull().default(""),
  author: text("author").notNull().default(""),
  licence: text("licence").notNull().default(""),
  pageUrl: text("page_url").notNull().default(""),
  caption: text("caption").notNull().default(""),
  uploaded: boolean("uploaded").notNull().default(false),
}, t => [index("images_video").on(t.videoId)]);

/* one line per paid operation; cost is in millionths of a dollar */
export const usage = pgTable("usage", {
  id: id(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  videoId: text("video_id").references(() => videos.id, { onDelete: "set null" }),
  kind: text("kind").notNull(), // a service of lib/services.ts, or runpod
  cost: bigint("cost", { mode: "number" }).notNull(),
  own: boolean("own").notNull().default(false), // paid with the person's own key: outside the team's budgets
  settled: boolean("settled").notNull().default(false),
  detail: jsonb("detail").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: at("created_at").notNull().defaultNow(),
}, t => [index("usage_month").on(t.kind, t.createdAt), index("usage_user").on(t.userId, t.createdAt)]);

/* The voices people can choose. Adding one is a new row and its files, with no change to the code. */
export const voices = pgTable("voices", {
  id: text("id").primaryKey(), // also the name of its files in the private storage: ref/<id>.wav, ref/<id>.txt, sample/<id>-fr.mp3
  name: text("name").notNull(),
  woman: boolean("woman").notNull(),
  fr: text("fr").notNull(), // where the accent comes from, in French then in English
  en: text("en").notNull(),
  langs: jsonb("langs").$type<Lang[]>().notNull(),
  credit: text("credit"),
  rank: integer("rank").notNull().default(100),
  ext: text("ext").notNull().default("mp3"), // format of the sample
  addedBy: text("added_by").references(() => user.id, { onDelete: "set null" }), // who confirmed that the person agreed
  createdAt: at("created_at").notNull().defaultNow(),
});
const bytea = customType<{ data: Buffer }>({ dataType: () => "bytea" });
/* safety copy of the recordings; the app reads them from the private storage */
export const voiceFiles = pgTable("voice_files", {
  voiceId: text("voice_id").notNull().references(() => voices.id, { onDelete: "cascade" }),
  path: text("path").notNull(),
  data: bytea("data").notNull(),
}, t => [primaryKey({ columns: [t.voiceId, t.path] })]);
