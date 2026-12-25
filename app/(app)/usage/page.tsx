import Link from "next/link";
import { and, desc, eq, gte, sum } from "drizzle-orm";
import { Meter } from "@/components/meter";
import { requireUser } from "@/lib/auth";
import { monthStart, monthUsage } from "@/lib/budget";
import { db } from "@/lib/db";
import { usage, videos } from "@/lib/db/app-schema";
import { ui } from "@/lib/locale";
import { kinds, money, monthName } from "@/lib/text";
export default async function Page() {
  const u = await requireUser(), { l, t } = await ui(), mine = await monthUsage(u.id), m = (d: number) => money(d, l);
  const list = await db.select({ id: videos.id, title: videos.title, n: sum(usage.cost).mapWith(Number) }).from(usage).innerJoin(videos, eq(usage.videoId, videos.id)).where(and(eq(usage.userId, u.id), gte(usage.createdAt, monthStart()))).groupBy(videos.id, videos.title).orderBy(desc(sum(usage.cost))).limit(30);
  return <div className="page max-w-3xl!"><h1>{t("Ma consommation", "My usage")}</h1><p className="mt-2 text-soft">{t(`En ${monthName(l)}.`, `In ${monthName(l)}.`)}</p>
    <div className="mt-8 max-w-md">{u.limitCents != null ? <Meter label={t("Dépensé ce mois-ci", "Spent this month")} used={mine.total} cap={u.limitCents / 100} text={m(mine.total)} of={t(`sur ${m(u.limitCents / 100)}`, `of ${m(u.limitCents / 100)}`)} /> : <><p className="font-semibold">{t("Dépensé ce mois-ci", "Spent this month")}</p><p className="mt-1 text-4xl font-bold tracking-tight tabular-nums">{m(mine.total)}</p></>}</div>
    <dl className="mt-8 grid gap-x-10 sm:grid-cols-3">{kinds(t).filter(([k]) => mine[k] > 0 || k === "runpod").map(([k, n]) => <div key={k} className="flex justify-between border-t border-line py-3 sm:block"><dt className="hint">{n}</dt><dd className="text-lg font-semibold tabular-nums">{m(mine[k])}</dd></div>)}</dl>
    {mine.own > 0 && <p className="mt-6">{t(`Avec vos propres clés : ${m(mine.own)}, hors budget de l’équipe.`, `With your own keys: ${m(mine.own)}, outside the team’s budget.`)}</p>}
    {list.length > 0 && <section className="mt-10"><h2>{t("Par vidéo", "By video")}</h2><ul className="mt-3">{list.map(x => <li key={x.id} className="flex justify-between gap-6 border-t border-line py-3"><Link className="font-semibold hover:underline" href={`/v/${x.id}`}>{x.title}</Link><span className="tabular-nums">{m(x.n / 1e6)}</span></li>)}</ul></section>}
    <p className="hint mt-6">{t("Une dépense en cours est comptée au maximum prévu, puis remplacée par son coût réel.", "A job in progress counts at its planned maximum, then at its real cost.")}</p></div>;
}
