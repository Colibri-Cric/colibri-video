import { cover } from "@/components/frame";
import { domainName, nb } from "./text";
import { DEFAULT_BRAND } from "./videos";
import type { Lang, Script } from "./script";
type V = { id: string; title: string; status: string; domain: string; lang: string; script: Script | null; brandId: string | null; createdAt: Date; videoPath: string | null };
export type Card = ReturnType<typeof card>;
export const card = (v: V, l: Lang, brands: { id: string; color: string }[]) => { const c = cover(v.script, v.title, v.lang); return { id: v.id, title: nb(v.title), text: c.text, img: c.img, status: v.status, domain: domainName(v.domain, l), color: brands.find(b => b.id === v.brandId)?.color ?? DEFAULT_BRAND.color, date: v.createdAt.toISOString() } };
