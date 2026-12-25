import Link from "next/link";
import { eq } from "drizzle-orm";
import { How } from "@/components/how";
import { wayOf } from "@/lib/way";
import { Keys, Mcp, PickAi } from "@/components/keys";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { user } from "@/lib/db/auth-schema";
import { claudeSince } from "@/lib/claude";
import { MCP_URL } from "@/lib/env";
import { choose, shownKeys, teamFree, teamHas } from "@/lib/keys";
import { ui } from "@/lib/locale";
import { day } from "@/lib/text";
import { AIS } from "@/lib/services";
export default async function Page() {
  const u = await requireUser(), { l, t } = await ui(), [since, have, all, free, [me], ready] = await Promise.all([claudeSince(u.id), shownKeys(u.id), teamHas(), teamFree(), db.select({ ai: user.aiChoice, team: user.teamKeys, models: user.aiModels }).from(user).where(eq(user.id, u.id)), choose(u.id)]), shared = me?.team ? all : [], can = AIS.filter(a => have[a] || shared.includes(a));
  return <div className="page"><div className="max-w-3xl"><h1>{t("Réglages", "Settings")}</h1><p className="mt-1 text-soft">{t("Choisissez comment vos scripts sont écrits : avec une clé d’IA, ou avec votre abonnement Claude.", "Choose how your scripts are written: with an AI key, or with your Claude subscription.")}</p>
    <How way={wayOf(ready, !!since)} claude={!!since} teamOk={!me?.team ? "no" : AIS.some(a => shared.includes(a)) ? "yes" : "empty"} t={t} />
    <section className="mt-12" id="keys"><h2>{t("Mes clés d’IA", "My AI keys")}</h2><p className="hint mb-4 mt-1">{t("Une seule IA suffit. Vos clés sont chiffrées et personne ne peut les relire, même un administrateur. Ce que vous dépensez avec elles est facturé par le service choisi, hors budget de l’équipe.", "One AI is enough. Your keys are encrypted and nobody can read them again, not even an administrator. What you spend with them is billed by the service you chose, outside the team’s budget.")}</p><Keys have={have} shared={shared} models={me?.models ?? {}} free={free} />{can.length > 1 && <PickAi value={me?.ai ?? ""} options={can} />}</section>
    <section className="mt-12" id="claude"><h2>{t("Mon abonnement Claude, sans clé", "My Claude subscription, without a key")}</h2><p className="hint mb-4 mt-1">{t("Claude écrit le script et l’envoie ici. Cette connexion s’appelle MCP.", "Claude writes the script and sends it here. This connection is called MCP.")}</p>{since ? <><div className="card flex flex-wrap items-center gap-x-5 gap-y-2 p-5"><p className="flex min-w-60 flex-1 items-center gap-2.5 font-medium"><i className="size-2 rounded-full bg-green" />{t(`Claude connecté le ${day(since, l)}`, `Claude connected on ${day(since, l)}`)}</p><Link className="btn quiet" href="/">{t("Demander un script", "Ask for a script")}</Link><p className="hint w-full">{t("Les scripts demandés à Claude comptent dans votre abonnement et arrivent dans Mes vidéos. Claude ne peut ni créer la vidéo ni rien supprimer. Pour arrêter, retirez le connecteur dans Claude.", "Scripts asked from Claude count towards your subscription and arrive in My videos. Claude cannot make the video or delete anything. To stop, remove the connector in Claude.")}</p></div><details className="mt-4"><summary className="link cursor-pointer">{t("Revoir les étapes de connexion", "See the connection steps again")}</summary><div className="mt-4"><Mcp url={MCP_URL} /></div></details></> : <Mcp url={MCP_URL} />}</section></div></div>;
}
