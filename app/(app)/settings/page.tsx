import { eq } from "drizzle-orm";
import { Keys, Mcp, PickAi } from "@/components/keys";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { user } from "@/lib/db/auth-schema";
import { MCP_URL } from "@/lib/env";
import { shownKeys, teamFree, teamHas } from "@/lib/keys";
import { ui } from "@/lib/locale";
import { AIS } from "@/lib/services";
export default async function Page() {
  const u = await requireUser(), { t } = await ui(), [have, all, free, [me]] = await Promise.all([shownKeys(u.id), teamHas(), teamFree(), db.select({ ai: user.aiChoice, team: user.teamKeys, models: user.aiModels }).from(user).where(eq(user.id, u.id))]), shared = me?.team ? all : [], can = AIS.filter(a => have[a] || shared.includes(a));
  return <div className="page"><div className="max-w-3xl"><h1>{t("Réglages", "Settings")}</h1><p className="mt-1 text-soft">{t("Choisissez comment vos scripts sont écrits : avec une clé d’IA, ou avec votre abonnement Claude.", "Choose how your scripts are written: with an AI key, or with your Claude subscription.")}</p>
    <section className="mt-8"><h2>{t("Mes clés d’IA", "My AI keys")}</h2><p className="hint mb-4 mt-1">{t("Une seule IA suffit. Vos clés sont chiffrées et personne ne peut les relire, même un administrateur. Ce que vous dépensez avec elles est facturé par le service choisi, hors budget de l’équipe.", "One AI is enough. Your keys are encrypted and nobody can read them again, not even an administrator. What you spend with them is billed by the service you chose, outside the team’s budget.")}</p><Keys have={have} shared={shared} models={me?.models ?? {}} free={free} />{can.length > 1 && <PickAi value={me?.ai ?? ""} options={can} />}</section>
    <section className="mt-12" id="claude"><h2>{t("Mon abonnement Claude, sans clé", "My Claude subscription, without a key")}</h2><p className="hint mb-4 mt-1">{t("Claude écrit le script et l’envoie ici. Cette connexion s’appelle MCP.", "Claude writes the script and sends it here. This connection is called MCP.")}</p><Mcp url={MCP_URL} /></section></div></div>;
}
