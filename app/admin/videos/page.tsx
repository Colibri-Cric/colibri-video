import Link from "next/link";
import { Frame, cover } from "@/components/frame";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { brands } from "@/lib/db/app-schema";
import { user } from "@/lib/db/auth-schema";
import { ui } from "@/lib/locale";
import { day, domainName, STATUS } from "@/lib/text";
import { DEFAULT_BRAND, listVideos } from "@/lib/videos";
export default async function Page() {
  const u = await requireAdmin(), { l, t } = await ui(), list = await listVideos(u, true), names = new Map((await db.select({ id: user.id, name: user.name }).from(user)).map(x => [x.id, x.name])), col = new Map((await db.select().from(brands)).map(b => [b.id, b.color]));
  return <><h1>{t("Vidéos de l’équipe", "Team videos")}</h1>{!list.length ? <p className="mt-6">{t("Personne n’a encore créé de vidéo.", "Nobody has created a video yet.")}</p> : <div className="card mt-6 overflow-x-auto"><table className="w-full min-w-[720px] text-left [&_td]:pl-5 [&_th]:pl-5"><thead className="bg-mist"><tr>{[t("Vidéo", "Video"), t("Personne", "Person"), t("État", "Status"), t("Créée le", "Created"), t("Supprimée le", "Deleted on")].map(x => <th key={x} className="py-2.5 pr-5">{x}</th>)}</tr></thead><tbody>{list.map(v => { const c = cover(v.script, v.title, v.lang); return <tr key={v.id} className="border-t border-line [&>td]:py-3 [&>td]:pr-5"><td><Link href={`/v/${v.id}`} className="group flex items-center gap-4"><Frame text={c.text} img={c.img} color={col.get(v.brandId ?? "") ?? DEFAULT_BRAND.color} className="w-9 shrink-0 rounded!" /><span><span className="block font-medium group-hover:underline">{v.title}</span><span className="hint">{domainName(v.domain, l)}</span></span></Link></td><td>{names.get(v.userId)}</td><td className="font-semibold">{t(...(STATUS[v.status] ?? STATUS.failed))}</td><td className="text-soft">{day(v.createdAt, l)}</td><td className="text-soft">{v.videoPath && v.expiresAt ? day(v.expiresAt, l) : ""}</td></tr> })}</tbody></table></div>}</>;
}
