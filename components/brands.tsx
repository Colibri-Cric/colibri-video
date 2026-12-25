"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { deleteBrand, saveBrand } from "@/app/actions";
import { errText } from "@/lib/text";
import { Sure } from "./bits";
import type { Brand } from "./create";
import { Frame } from "./frame";
import { useUi } from "./lang";
export function BrandForm({ b }: { b?: Brand }) {
  const { t } = useUi(), router = useRouter(), [color, set] = useState(b?.color ?? "#1f6feb"), [auto, setAuto] = useState(!b), [msg, setMsg] = useState<[boolean, string] | null>(null), [busy, go] = useState(false), k = b?.id ?? "new";
  return <form className="grid gap-6 p-5 sm:grid-cols-[104px_1fr]" onSubmit={async e => { e.preventDefault(); const form = e.currentTarget, f = new FormData(form); f.set("id", b?.id ?? ""); if (auto && (f.get("logo") as File)?.size) f.delete("color"); else f.set("color", color); go(true); const r = await saveBrand(f).catch(() => ({ ok: false as const, error: "other" })); go(false); if (r.ok) { set(r.color); setMsg([true, t("Marque enregistrée", "Brand saved")]); if (!b) form.reset(); router.refresh() } else setMsg([false, errText(r.error, t)]) }}>
    <div className="relative w-[104px]"><Frame text={b?.name ?? t("Votre marque", "Your brand")} color={color} className="w-full" />{b?.logo && <span className="absolute inset-x-3 bottom-4 grid h-12 place-items-center rounded-lg bg-card p-1.5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/api/files/${b.logo}`} alt={t(`Logo de ${b.name}`, `${b.name} logo`)} className="h-9 w-full object-contain" /></span>}</div>
    <div className="grid content-start gap-5 sm:grid-cols-2"><div><label className="lab" htmlFor={k + "n"}>{t("Nom", "Name")}</label><input id={k + "n"} name="name" className="field" required maxLength={60} defaultValue={b?.name} /></div>
      <div><label className="lab" htmlFor={k + "l"}>{b?.logo ? t("Changer le logo", "Change the logo") : t("Logo (PNG de préférence)", "Logo (PNG preferred)")}</label><input id={k + "l"} name="logo" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="field" onChange={() => setAuto(true)} /></div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 sm:col-span-2"><input id={k + "c"} type="color" value={color} onChange={e => { set(e.target.value); setAuto(false) }} className="h-11 w-16 rounded-lg" /><label htmlFor={k + "c"} className="cursor-pointer font-medium">{t("Couleur principale", "Main colour")}</label><span className="hint">{t("Sans choix de votre part, elle est prise dans le logo.", "If you do not choose one, it is taken from the logo.")}</span></div>
      <div className="flex flex-wrap items-center gap-5 sm:col-span-2"><button className={b ? "btn quiet" : "btn"} disabled={busy}>{b ? t("Enregistrer", "Save") : t("Ajouter la marque", "Add the brand")}</button>{b && <Sure label={t("Supprimer", "Delete")} ask={t("Les vidéos déjà faites ne changent pas. Les projets en cours reprennent la marque principale. Supprimer ?", "Videos already made do not change. Projects in progress go back to the main brand. Delete?")} action={() => deleteBrand(b.id)} />}{msg && <span role="status" className={msg[0] ? "font-semibold text-deep" : "font-semibold text-bad"}>{msg[1]}</span>}</div></div></form>;
}
