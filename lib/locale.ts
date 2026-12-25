import "server-only";
import { cookies } from "next/headers";
import { makeT } from "./text";
import type { Lang } from "./script";
export async function theme() { const x = (await cookies()).get("theme")?.value; return x === "dark" || x === "light" ? x : undefined }
export async function ui() { const l: Lang = (await cookies()).get("ui")?.value === "en" ? "en" : "fr"; return { l, t: makeT(l) } }
