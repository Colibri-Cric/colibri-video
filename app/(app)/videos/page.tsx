import Link from "next/link";
import { Library } from "@/components/cards";
import { Icon, I } from "@/components/mark";
import { card } from "@/lib/card";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { brands } from "@/lib/db/app-schema";
import { ui } from "@/lib/locale";
import { day } from "@/lib/text";
import { listVideos } from "@/lib/videos";
export default async function Page() {
  const u = await requireUser(), { l, t } = await ui(), list = await listVideos(u), all = await db.select().from(brands), now = new Date().getTime(), soon = list.filter(v => v.videoPath && !v.downloadedAt && v.expiresAt && v.expiresAt.getTime() - now < 3 * 864e5);
  return <div className="page"><div className="flex flex-wrap items-center justify-between gap-4"><h1>{t("Mes vidéos", "My videos")}</h1><Link className="btn" href="/"><Icon d={I.plus} size={18} />{t("Nouvelle vidéo", "New video")}</Link></div>
    {soon.map(v => <p key={v.id} className="note mt-5">{t(`« ${v.title} » sera supprimée le ${day(v.expiresAt!, l)} et n’a pas encore été téléchargée.`, `“${v.title}” will be deleted on ${day(v.expiresAt!, l)} and has not been downloaded yet.`)} <Link className="link" href={`/v/${v.id}`}>{t("Télécharger", "Download")}</Link></p>)}
    {list.length ? <Library list={list.map(v => card(v, l, all))} /> : <p className="mt-6 max-w-[46ch] text-soft">{t("Rien pour le moment. Donnez un sujet, relisez le script, puis téléchargez votre première vidéo.", "Nothing yet. Give a subject, check the script, then download your first video.")}</p>}</div>;
}
