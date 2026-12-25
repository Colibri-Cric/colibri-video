import { Settings } from "@/components/team";
import { Keys } from "@/components/keys";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/budget";
import { shownKeys, teamHas } from "@/lib/keys";
import { ui } from "@/lib/locale";
import { workerReady } from "@/lib/runpod";
export default async function Page() {
  await requireAdmin(); const { t } = await ui(), s = await getSettings(), have = await shownKeys(null), shared = await teamHas();
  return <div className="max-w-3xl"><h1>{t("Réglages de l’équipe", "Team settings")}</h1>
    <section className="mt-6"><h2>{t("Clés d’IA de l’équipe", "Team AI keys")}</h2><p className="hint mb-4 mt-1">{t("Facultatif. Elles servent seulement aux personnes que vous autorisez dans Membres, dans la limite des budgets ci-dessous.", "Optional. Only the people you allow in Members can use them, within the budgets below.")}</p><Keys team have={have} shared={shared} /></section>
    <Settings s={{ provider: s.provider, gemini: s.geminiCents / 100, deepseek: s.deepseekCents / 100, mistral: s.mistralCents / 100, anthropic: s.anthropicCents / 100, openai: s.openaiCents / 100, runpod: s.runpodCents / 100, keepDays: s.keepDays }} has={shared} worker={workerReady()} /></div>;
}
