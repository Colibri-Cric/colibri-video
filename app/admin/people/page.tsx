import { and, asc, gt, isNull } from "drizzle-orm";
import { CancelInvite, Invite, Person, Rules } from "@/components/team";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { invites } from "@/lib/db/app-schema";
import { user } from "@/lib/db/auth-schema";
import { ui } from "@/lib/locale";
import { day } from "@/lib/text";
export default async function Page() {
  const me = await requireAdmin(), { l, t } = await ui(), people = await db.select().from(user).orderBy(asc(user.name)), wait = (await db.select().from(invites).where(and(isNull(invites.usedAt), gt(invites.expiresAt, new Date())))).filter(i => !people.some(p => p.email === i.email));
  return <><div className="flex flex-wrap items-center justify-between gap-4"><div><h1>{t("Membres", "Members")}</h1><p className="mt-1 text-soft">{t("Qui peut utiliser l’application, avec quelles clés d’IA et quelle limite de dépense.", "Who can use the app, with which AI keys and what spending limit.")}</p></div><Invite /></div>
    <section className="card mt-6"><ul>{people.map(p => <Person key={p.id} p={{ id: p.id, name: p.name, email: p.email, role: p.role, limitCents: p.limitCents, disabled: p.disabled, teamKeys: p.teamKeys }} me={p.id === me.id} />)}</ul></section>
    {wait.length > 0 && <section className="mt-8"><h2 className="mb-3">{t("Invitations en attente", "Pending invitations")}</h2><ul className="card">{wait.map(i => <li key={i.id} className="flex flex-wrap items-center gap-x-6 gap-y-1 border-t border-line px-5 py-4 first:border-0"><span className="min-w-52 flex-1"><b className="block font-medium">{i.name}</b><span className="hint break-all">{i.email}</span></span><span className="hint">{i.teamKeys ? t("Clés de l’équipe", "Team keys") : t("Ses propres clés", "Their own keys")}</span><span className="hint">{t(`Valable jusqu’au ${day(i.expiresAt, l)}`, `Valid until ${day(i.expiresAt, l)}`)}</span><CancelInvite id={i.id} /></li>)}</ul></section>}<Rules /></>;
}
