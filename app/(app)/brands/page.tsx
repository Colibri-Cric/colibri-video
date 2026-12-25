import { asc } from "drizzle-orm";
import { BrandForm } from "@/components/brands";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { brands } from "@/lib/db/app-schema";
import { DEFAULT_BRAND } from "@/lib/videos";
import { ui } from "@/lib/locale";
export default async function Page() {
  await requireUser(); const { t } = await ui(), l = await db.select().from(brands).orderBy(asc(brands.name));
  const row = (n: string, c: string, note?: string) => <><span className="size-9 shrink-0 rounded-lg" style={{ background: c }} /><span className="flex-1 font-medium">{n}</span><span className="hint">{note}</span></>;
  return <div className="page"><h1>{t("Marques", "Brands")}</h1><p className="mt-1 max-w-[65ch] text-soft">{t("Le nom, la couleur et le logo appliqués aux vidéos.", "The name, colour and logo used on the videos.")}</p>
    <div className="card mt-6 max-w-4xl divide-y divide-line"><div className="flex items-center gap-4 px-5 py-4">{row(DEFAULT_BRAND.name, DEFAULT_BRAND.color, t("Marque principale", "Main brand"))}</div>
      {l.map(b => <details key={b.id + (b.logoPath ?? "") + b.color} className="group"><summary className="flex list-none items-center gap-4 rounded-xl px-5 py-4 hover:bg-mist [&::-webkit-details-marker]:hidden">{row(b.name, b.color)}<span className="link">{t("Modifier", "Edit")}</span></summary><BrandForm b={{ id: b.id, name: b.name, color: b.color, logo: b.logoPath ?? "" }} /></details>)}</div>
    <section className="card mt-6 max-w-4xl"><h2 className="px-5 pt-5">{t("Ajouter une marque", "Add a brand")}</h2><BrandForm key={"new" + l.length} /></section></div>;
}
