import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { card } from "@/lib/card";
import { Create } from "@/components/create";
import { Tour } from "@/components/tour";
import { claudeSince } from "@/lib/claude";
import { choose } from "@/lib/keys";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { brands } from "@/lib/db/app-schema";
import { user } from "@/lib/db/auth-schema";
import { getSettings } from "@/lib/budget";
import { wayOf } from "@/lib/way";
import { Cards } from "@/components/cards";
import { estimate } from "@/lib/ai/cost";
import { modelName } from "@/lib/services";
import { money } from "@/lib/text";
import { listVoices } from "@/lib/voices";
import { ui } from "@/lib/locale";
import { DEFAULT_BRAND, listVideos } from "@/lib/videos";
export const maxDuration = 300; // research and writing continue after the answer is sent
export default async function Page({ searchParams }: PageProps<"/">) { const u = await requireUser(), { l, t } = await ui(), last = (await listVideos(u)).slice(0, 3); const ready = await choose(u.id), claude = !!await claudeSince(u.id); const b = await db.select().from(brands).orderBy(asc(brands.name)); const [me] = await db.select({ seen: user.tourAt }).from(user).where(eq(user.id, u.id)); return <><Tour start={!me?.seen || "tour" in await searchParams} way={wayOf(ready, claude)} days={(await getSettings()).keepDays} /><Create claude={claude ? typeof ready === "string" ? "only" : "also" : ""} voices={await listVoices()} cost={typeof ready === "string" ? "" : (ready.free ? t(`Préparer le script est gratuit avec ${modelName(ready.name, ready.model)}, dans la limite du jour.`, `Preparing the script is free with ${modelName(ready.name, ready.model)}, within the daily limit.`) : t(`Préparer le script coûte environ ${money(estimate(ready.name, ready.model), l)} avec ${modelName(ready.name, ready.model)}, ${ready.own ? "sur votre compte" : "sur le budget de l’équipe"}.`, `Preparing the script costs about ${money(estimate(ready.name, ready.model), l)} with ${modelName(ready.name, ready.model)}, ${ready.own ? "on your account" : "from the team’s budget"}.`)) + " " + t("Vous le vérifiez avant la vidéo.", "You check it before the video is made.")} note={claude ? "" : ready === "key" ? t("Aucune IA n’est encore branchée. Ajoutez une clé, ou utilisez votre abonnement Claude.", "No AI is connected yet. Add a key, or use your Claude subscription.") : ready === "search" ? t("Il manque une clé Tavily, gratuite, pour la recherche des sources.", "A free Tavily key is missing to find sources.") : ""} house={{ id: "", ...DEFAULT_BRAND }} brands={b.map(x => ({ id: x.id, name: x.name, color: x.color, logo: x.logoPath ?? "" }))}>{last.length > 0 && <section className="mt-14"><div className="flex items-baseline justify-between"><h2>{t("Vidéos récentes", "Recent videos")}</h2><Link className="link" href="/videos">{t("Tout voir", "See all")}</Link></div><Cards list={last.map(v => card(v, l, b))} /></section>}</Create></> }
