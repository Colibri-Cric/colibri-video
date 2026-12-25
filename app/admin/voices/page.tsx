import { AddVoice, VoiceRow } from "@/components/voices";
import { requireAdmin } from "@/lib/auth";
import { ui } from "@/lib/locale";
import { listVoices } from "@/lib/voices";
export default async function Page() {
  await requireAdmin(); const { t } = await ui(), list = await listVoices();
  return <><h1>{t("Voix", "Voices")}</h1><p className="mt-1 text-soft">{t("Les voix que l’équipe peut choisir. Les enregistrements restent privés.", "The voices the team can choose. The recordings stay private.")}</p>
    <AddVoice /><ul className="card mt-6">{list.map(v => <VoiceRow key={v.id} v={v} />)}</ul></>;
}
