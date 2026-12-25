import Link from "next/link";
import { gte } from "drizzle-orm";
import { Avatar } from "@/components/avatar";
import { Meter } from "@/components/meter";
import { requireAdmin } from "@/lib/auth";
import { capOf, getSettings, monthStart, monthUsage, usageByUser } from "@/lib/budget";
import { db } from "@/lib/db";
import { videos } from "@/lib/db/app-schema";
import { user } from "@/lib/db/auth-schema";
import { teamHas } from "@/lib/keys";
import { ui } from "@/lib/locale";
import { kinds, money, monthName } from "@/lib/text";
export default async function Page() {
  await requireAdmin(); const { l, t } = await ui(), m = (d: number) => money(d, l), s = await getSettings(), all = await monthUsage(), has = await teamHas(), K = kinds(t).filter(([k]) => k === "runpod" || all[k] > 0 || has.includes(k)), by = await usageByUser(), people = await db.select().from(user), made = await db.select({ u: videos.userId, p: videos.videoPath }).from(videos).where(gte(videos.createdAt, monthStart()));
  const hot = K.filter(([k]) => all[k] >= capOf(s, k) / 100 * .8), row = people.map(p => ({ p, n: made.filter(v => v.u === p.id).length, k: K.map(([k]) => (by.find(x => x.userId === p.id && x.kind === k)?.n ?? 0) / 1e6) })).map(r => ({ ...r, sum: r.k.reduce((a, b) => a + b, 0) })).sort((a, b) => b.sum - a.sum);
  const top = Math.max(.01, ...row.map(r => r.sum));
  return <><h1>{t("Vue d’ensemble", "Overview")}</h1><p className="mt-1 text-soft">{t(`En ${monthName(l)} : ${made.length} vidéo${made.length > 1 ? "s" : ""} en tout, dont ${made.filter(v => v.p).length} terminée${made.filter(v => v.p).length > 1 ? "s" : ""}.`, `In ${monthName(l)}: ${made.length} video${made.length === 1 ? "" : "s"} in all, ${made.filter(v => v.p).length} finished.`)}</p>
    {hot.map(([k, n]) => <p key={k} className="note mt-5">{all[k] >= capOf(s, k) / 100 ? t(`${n} : budget du mois atteint. Les nouvelles demandes sont bloquées.`, `${n}: this month’s budget is used up. New requests are blocked.`) : t(`${n} : plus de 80 % du budget du mois est utilisé.`, `${n}: more than 80% of this month’s budget is used.`)}</p>)}
    <div className="mt-6 grid gap-4 md:grid-cols-3">{K.map(([k, n]) => <Meter key={k} label={n} used={all[k]} cap={capOf(s, k) / 100} text={m(all[k])} of={t(`sur ${m(capOf(s, k) / 100)}`, `of ${m(capOf(s, k) / 100)}`)} />)}</div>
    {K.length === 1 && <p className="note mt-6">{t("Aucune clé d’IA n’est partagée avec l’équipe. Chacun peut utiliser la sienne.", "No AI key is shared with the team. Everyone can use their own.")} <Link className="link" href="/admin/settings">{t("Ajouter une clé d’équipe", "Add a team key")}</Link></p>}
    <section className="card mt-6 overflow-hidden"><div className="flex items-center justify-between gap-4 p-5"><h2>{t("Consommation par membre", "Usage by member")}</h2><Link className="link" href="/admin/settings">{t("Modifier les budgets", "Change the budgets")}</Link></div><div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left [&_td]:px-5 [&_th]:px-5"><thead className="bg-mist"><tr>{[t("Membre", "Member"), t("Vidéos", "Videos"), t("IA", "AI"), t("Voix et vidéo", "Voice and video"), t("Total du mois", "Month total")].map(x => <th key={x} className="py-2.5">{x}</th>)}</tr></thead><tbody>{row.map(r => { const cap = r.p.limitCents == null ? null : r.p.limitCents / 100; return <tr key={r.p.id} className="border-t border-line tabular-nums"><td className="py-3.5"><span className="flex items-center gap-3"><Avatar name={r.p.name} /><span className="font-medium">{r.p.name}</span></span></td><td>{r.n}</td><td>{m(r.sum - r.k[r.k.length - 1])}</td><td>{m(r.k[r.k.length - 1])}</td><td className="w-56"><span className="font-medium">{m(r.sum)}</span>{cap != null && <span className="text-soft"> {t(`sur ${m(cap)}`, `of ${m(cap)}`)}</span>}<span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-press"><span className="block h-full rounded-full bg-blue" style={{ width: `${Math.min(100, r.sum / (cap || top) * 100)}%` }} /></span></td></tr> })}</tbody></table></div></section></>;
}
