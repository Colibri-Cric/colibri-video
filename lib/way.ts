import type { Way } from "@/components/tour";
import type { Choice } from "./keys";
/* how a person's next script will be written, and so who pays */
export const wayOf = (c: Choice | "key" | "search", claude: boolean): Way => typeof c === "string" ? { kind: claude ? "claude" : c, free: false, claudeToo: false } : { kind: c.own ? "own" : "team", free: c.free, claudeToo: claude };
