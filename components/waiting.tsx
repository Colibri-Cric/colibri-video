"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { startScript, stopVideo } from "@/app/actions";
import { errText, STEP } from "@/lib/text";
import { useUi } from "./lang";
import { Icon, I } from "./mark";
import { TopBar } from "./steps";
const ORDER = { script: ["research", "writing", "checking", "photos"], video: ["queue", "voice", "timing", "frames", "upload"] };
export function Waiting({ id, title, first, kind, children }: { title: string; children: React.ReactNode; id: string; first: { step: string; progress: number }; kind: "script" | "video" }) {
  const { t } = useUi(), router = useRouter(), [s, set] = useState(first), [lost, setLost] = useState(false);
  useEffect(() => { let on = true, k: ReturnType<typeof setTimeout>; const ask = async () => { try { const r = await fetch(`/api/videos/${id}`); if (!r.ok) throw 0; const x = await r.json(); if (!on) return; setLost(false); set(x); if (!["researching", "queued", "rendering"].includes(x.status)) { router.refresh(); return } } catch { setLost(true) } if (on) k = setTimeout(ask, document.hidden ? 15000 : 4000) }; k = setTimeout(ask, 1500); return () => { on = false; clearTimeout(k) } }, [id, router]);
  const steps = ORDER[kind], at = Math.max(0, steps.indexOf(s.step));
  const share = kind === "video" && s.step === "frames" ? s.progress : Math.round(at / steps.length * 100);
  return <><TopBar title={title} at={kind === "script" ? 1 : 2}>{kind === "video" && <button className="btn quiet" onClick={() => stopVideo(id)}>{t("Arrêter", "Stop")}</button>}</TopBar>
    <div className="editor flip"><section className="canvas big">{children}</section><section className="flex flex-col justify-center border-line p-6 lg:border-l lg:p-10">
    <h1>{kind === "script" ? t("Le script se prépare", "The script is being prepared") : t("La vidéo se fabrique", "The video is being made")}</h1>
    <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-press" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={share} aria-label={t("Avancement", "Progress")}><div className="h-full rounded-full bg-blue transition-[width] duration-700" style={{ width: `${Math.max(4, share)}%` }} /></div>
    <ol className="mt-6 space-y-1" aria-live="polite">{steps.map((x, i) => <li key={x} aria-current={i === at ? "step" : undefined} className={`flex min-h-10 items-center gap-3 ${i > at ? "text-soft" : i === at ? "font-semibold" : ""}`}><span aria-hidden className={`grid size-6 shrink-0 place-items-center rounded-full ${i < at ? "bg-wash text-deep" : i === at ? "border-[3px] border-blue border-r-transparent motion-safe:animate-spin" : "border-2 border-line"}`}>{i < at && <Icon d={I.check} size={14} />}</span><span className="flex-1">{t(...STEP[x])}</span>{x === "frames" && i === at && s.progress > 0 && <span className="tabular-nums">{s.progress} %</span>}<span className="sr-only">{i < at ? t("terminé", "done") : ""}</span></li>)}</ol>
    <p className="hint mt-6">{t("Vous pouvez fermer cette page. Le travail continue et vous le retrouverez dans Mes vidéos.", "You can close this page. The work continues and you will find it in My videos.")}</p>{lost && <p className="note mt-4">{t("Connexion interrompue. Nouvel essai automatique.", "Connection lost. Trying again automatically.")}</p>}</section></div></>;
}
export function Retry({ id, title, details, error }: { id: string; title: string; details: string; error: string | null }) {
  const { t } = useUi(), router = useRouter(), [d, set] = useState({ title, details }), [e, setE] = useState(error), [busy, go] = useState(false);
  return <form className="space-y-5" onSubmit={async x => { x.preventDefault(); go(true); const r = await startScript(id, d); if (r.ok) router.refresh(); else { setE(r.error); go(false) } }}>
    <h1>{t("Le script n’est pas encore prêt", "The script is not ready yet")}</h1>{e && <p className="wrong" role="alert">{errText(e, t)}{["nokey", "key", "credit", "search", "searchkey", "searchquota", "busy", "model"].includes(e) && <> <Link className="link" href="/settings">{t("Ouvrir les réglages", "Open settings")}</Link></>}</p>}
    <div><label className="lab" htmlFor="t">{t("Titre ou angle", "Title or angle")}</label><textarea id="t" className="field" rows={2} required minLength={4} maxLength={240} value={d.title} onChange={x => set({ ...d, title: x.target.value })} /></div>
    <div><label className="lab" htmlFor="i">{t("Informations à inclure", "Facts to include")}</label><textarea id="i" className="field" rows={5} maxLength={6000} value={d.details} onChange={x => set({ ...d, details: x.target.value })} /></div>
    <button className="btn" disabled={busy}>{t("Préparer le script", "Prepare the script")}</button></form>;
}
