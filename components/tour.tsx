"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { tourSeen } from "@/app/actions";
import { useUi } from "./lang";

/* how this person's scripts are written: decides what the tour says about who pays */
export type Way = { kind: "claude" | "own" | "team" | "key" | "search"; free: boolean; claudeToo: boolean };
type Box = { x: number; y: number; w: number; h: number };
const PAD = 8, GAP = 14, EDGE = 12;
/* the visible elements of a step, as one rectangle (the menu exists twice: beside the page and at the bottom of a phone) */
function boxOf(q: string): Box | null {
  const r = [...document.querySelectorAll(q)].map(e => e.getBoundingClientRect()).filter(b => b.width > 0 && b.height > 0); if (!r.length) return null;
  const x = Math.min(...r.map(b => b.left)), y = Math.min(...r.map(b => b.top)); return { x, y, w: Math.max(...r.map(b => b.right)) - x, h: Math.max(...r.map(b => b.bottom)) - y };
}
/* first visit: five short bubbles. Closing it, at the end or before, means it is not shown again unless asked from the settings. */
export function Tour({ start, way, days }: { start: boolean; way: Way; days: number }) {
  const { t } = useUi(), [n, setN] = useState(start ? 0 : -1), [at, setAt] = useState<{ n: number; box: Box; top: number; left: number; w: number } | null>(null), card = useRef<HTMLDivElement>(null), next = useRef<HTMLButtonElement>(null);
  const video = t(" La création de la vidéo, elle, est toujours payée par le budget de l’équipe.", " Making the video is always paid from the team’s budget."), too = way.claudeToo ? t(" Vous pouvez aussi demander à Claude, avec votre abonnement.", " You can also ask Claude, with your subscription.") : "";
  const pay = way.kind === "claude" ? t("Claude est connecté. Vos scripts comptent dans votre abonnement Claude, sans autre frais.", "Claude is connected. Your scripts count towards your Claude subscription, at no other cost.")
    : way.kind === "own" ? (way.free ? t("Vos scripts sont écrits avec votre propre clé, gratuitement dans la limite du jour.", "Your scripts are written with your own key, free within the daily limit.") : t("Vos scripts sont écrits avec votre propre clé : c’est votre compte qui paie. Le prix est indiqué ici.", "Your scripts are written with your own key: your account pays. The price is shown here.")) + too
    : way.kind === "team" ? (way.free ? t("Vos scripts sont écrits avec la clé de l’équipe, gratuitement dans la limite du jour.", "Your scripts are written with the team’s key, free within the daily limit.") : t("Vos scripts sont payés par le crédit de l’équipe. Le prix est indiqué ici.", "Your scripts are paid from the team’s credit. The price is shown here.")) + too
    : way.kind === "search" ? t("Il manque encore une clé gratuite pour chercher les sources. Vous pourrez l’ajouter dans Réglages.", "A free key is still missing to find sources. You can add it in Settings.")
    : t("Rien n’est encore branché pour écrire vos scripts. Dans Réglages, vous pourrez utiliser votre abonnement Claude ou ajouter votre propre clé.", "Nothing is connected yet to write your scripts. In Settings, you can use your Claude subscription or add your own key.");
  const steps: [string, string, string][] = [
    ["#title", t("Écrivez votre sujet", "Write your subject"), t("Un titre ou un angle suffit, en une phrase.", "A title or an angle is enough, in one sentence.")],
    ["[data-tour=choices] .pill", t("Précisez vos choix", "Set your choices"), t("Domaine, langue, voix, vitesse, durée, public et marque. Plus vous êtes précis, plus le script l’est.", "Domain, language, voice, speed, length, audience and brand. The more precise you are, the more precise the script.")],
    ["[data-tour=pay]", t("Qui paie ?", "Who pays?"), pay + video],
    ["[data-tour=go]", t("Demandez le script", "Get the script"), way.kind === "claude" ? t("Votre demande est copiée et Claude s’ouvre. Collez-la dans la conversation, puis envoyez.", "Your request is copied and Claude opens. Paste it in the conversation, then send.") : t("L’application cherche les sources et écrit le script, en quelques minutes.", "The application finds the sources and writes the script, in a few minutes.")],
    ["nav a[href=\"/videos\"]", t("Retrouvez vos vidéos ici", "Find your videos here"), t(`Vérifiez le script, créez la vidéo, puis téléchargez-la : elle est gardée ${days} jours. Vous pourrez revoir cette visite dans Réglages.`, `Check the script, create the video, then download it: it is kept for ${days} days. You can replay this tour from Settings.`)]];
  const step = steps[n], q = step?.[0], close = () => { setN(-1); if (location.search) history.replaceState(null, "", "/"); tourSeen().catch(() => {}) };
  useEffect(() => {
    if (!q) return; let id = 0;
    const place = () => { const box = boxOf(q), h = card.current?.offsetHeight ?? 200, W = document.documentElement.clientWidth, H = innerHeight, w = Math.min(360, W - 2 * EDGE); if (!box) return;
      const below = box.y + box.h + PAD + GAP, above = box.y - PAD - GAP - h, top = below + h <= H - EDGE ? below : above >= EDGE ? above : H - EDGE - h; setAt({ n, box, top: Math.max(EDGE, top), left: Math.max(EDGE, Math.min(box.x - PAD, W - w - EDGE)), w }) };
    const soon = () => { cancelAnimationFrame(id); id = requestAnimationFrame(place) };
    document.querySelector(q)?.scrollIntoView({ block: "center" }); soon(); const later = setTimeout(place, 250); addEventListener("resize", soon); addEventListener("scroll", soon, true);
    return () => { cancelAnimationFrame(id); clearTimeout(later); removeEventListener("resize", soon); removeEventListener("scroll", soon, true) };
  }, [q, n]);
  const shown = at?.n === n; useEffect(() => { if (shown) next.current?.focus({ preventScroll: true }) }, [shown]);
  if (!step) return null; const last = n === steps.length - 1;
  const keys = (e: React.KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); close() } if (e.key !== "Tab") return; /* the keyboard stays in the bubble */ const l = [...card.current!.querySelectorAll<HTMLElement>("a,button")], a = document.activeElement, z = e.shiftKey ? l[0] : l.at(-1); if (a === z) { e.preventDefault(); (e.shiftKey ? l.at(-1) : l[0])?.focus() } };
  return <div className="fixed inset-0 z-50" onKeyDown={keys}>
    {at && <div aria-hidden className="pointer-events-none absolute rounded-xl outline-2 outline-white/90 motion-safe:transition-all motion-safe:duration-200" style={{ left: at.box.x - PAD, top: at.box.y - PAD, width: at.box.w + 2 * PAD, height: at.box.h + 2 * PAD, boxShadow: "0 0 0 9999px #0b0f16a8" }} />}
    <div ref={card} role="dialog" aria-modal="true" aria-labelledby="tour-h" aria-describedby="tour-p" className="menu absolute p-5! motion-safe:transition-[top,left] motion-safe:duration-200" style={at ? { left: at.left, top: at.top, width: at.w } : { visibility: "hidden", width: 360 }}>
      <h2 id="tour-h">{step[1]}</h2><p id="tour-p" className="mt-1.5">{step[2]}</p>
      {n === 2 && (way.kind === "key" || way.kind === "search") && <p className="mt-2"><Link className="link" href="/settings" onClick={close}>{t("Ouvrir Réglages", "Open Settings")}</Link></p>}
      <div className="mt-4 flex items-center gap-2"><span className="hint mr-auto tabular-nums">{t(`${n + 1} sur ${steps.length}`, `${n + 1} of ${steps.length}`)}</span>
        {!last && <button type="button" className="link px-2" onClick={close}>{t("Passer", "Skip")}</button>}{n > 0 && <button type="button" className="btn quiet" onClick={() => setN(n - 1)}>{t("Retour", "Back")}</button>}<button ref={next} type="button" className="btn" onClick={() => last ? close() : setN(n + 1)}>{last ? t("Terminer", "Finish") : t("Suivant", "Next")}</button></div></div></div>;
}
