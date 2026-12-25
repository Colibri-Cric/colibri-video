"use client";
import { useEffect, useRef, useState } from "react";
import { uploadImage, usePhoto as pickPhoto } from "@/app/actions";
import type { Found } from "@/lib/photos";
import type { SceneImage } from "@/lib/script";
import { errText } from "@/lib/text";
import { shrink } from "./create";
import { useUi } from "./lang";
import { Icon, I } from "./mark";
const findPhotos = async (q: string, signal?: AbortSignal) => { const r = await fetch(`/api/photos?q=${encodeURIComponent(q)}`, { signal }); if (!r.ok) throw new Error("search"); return await r.json() as Found[] };
/* choose another picture: from Wikimedia Commons, or from this computer */
export function PhotoDialog({ id, query, onPick, onClose }: { id: string; query: string; onPick: (i: SceneImage) => void; onClose: () => void }) {
  const { t } = useUi(), ref = useRef<HTMLDialogElement>(null), [q, setQ] = useState(query), [list, setList] = useState<Found[] | null>(null), [busy, setBusy] = useState(""), [err, setErr] = useState(""), [cred, setCred] = useState("");
  const search = async (x: string) => { setBusy("search"); setErr(""); try { setList(await findPhotos(x)) } catch { setErr(t("La recherche de photos ne répond pas. Réessayez dans un instant.", "Photo search is not answering. Try again in a moment.")) } setBusy("") };
  useEffect(() => { ref.current?.showModal(); const c = new AbortController(); if (query) findPhotos(query, c.signal).then(l => setList(x => x ?? l), () => {}); return () => c.abort() }, [query]);
  const done = (r: Awaited<ReturnType<typeof pickPhoto>>) => { setBusy(""); if (r.ok) onPick(r.image); else setErr(errText(r.error, t)) };
  return <dialog ref={ref} onClose={onClose} className="m-auto w-[min(860px,94vw)] rounded-2xl p-6"><div className="flex items-start justify-between gap-4"><h2>{t("Choisir une image", "Choose an image")}</h2><button className="icon -mr-2 -mt-2" aria-label={t("Fermer", "Close")} onClick={() => ref.current?.close()}><Icon d={I.x} /></button></div>
    <form className="mt-4 flex gap-2" onSubmit={e => { e.preventDefault(); search(q) }}><input className="field" value={q} onChange={e => setQ(e.target.value)} aria-label={t("Rechercher une photo", "Search for a photo")} placeholder={t("Lieu, objet, activité", "Place, object, activity")} /><button className="btn" disabled={!!busy}>{t("Rechercher", "Search")}</button></form>
    {err && <p className="wrong mt-3" role="alert">{err}</p>}
    <div className="mt-4 grid max-h-[48vh] grid-cols-2 gap-3 overflow-auto sm:grid-cols-4">{list?.map(f => <button key={f.page} disabled={!!busy} className="flex flex-col text-left" onClick={async () => { setBusy(f.page); done(await pickPhoto(id, f)) }}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={f.thumb} alt={f.desc || f.title} className={`h-44 w-full rounded-lg object-cover hover:shadow-[0_0_0_3px_var(--color-blue)] ${busy === f.page ? "opacity-40" : ""}`} loading="lazy" /><span className="hint line-clamp-2 mt-1">{busy === f.page ? t("Ajout…", "Adding…") : f.desc || f.title}</span></button>)}</div>
    {list?.length === 0 && <p className="hint mt-2">{t("Aucune photo libre trouvée. Essayez des mots plus simples, ou en anglais.", "No free photo found. Try simpler words.")}</p>}
    <p className="hint mt-3">{t("Photos réelles de Wikimedia Commons, libres d’usage avec crédit. Le crédit s’ajoute tout seul.", "Real photos from Wikimedia Commons, free to use with credit. The credit is added for you.")}</p>
    <div className="mt-5 border-t border-line pt-4"><p className="lab">{t("Ou une image de votre ordinateur", "Or an image from your computer")}</p><div className="grid gap-2 sm:grid-cols-2"><input className="field" value={cred} onChange={e => setCred(e.target.value)} maxLength={80} aria-label={t("Auteur à créditer", "Author to credit")} placeholder={t("Auteur à créditer", "Author to credit")} /><input type="file" className="field" accept="image/jpeg,image/png,image/webp" disabled={!!busy} aria-label={t("Image", "Image")} onChange={async e => { const f = e.target.files?.[0]; if (!f) return; setBusy("up"); try { const d = new FormData(); d.set("file", await shrink(f)); d.set("credit", cred); done(await uploadImage(id, d)) } catch { setBusy(""); setErr(errText("image", t)) } }} /></div></div></dialog>;
}
