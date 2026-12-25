"use client";
import { useFormStatus } from "react-dom";
import { useState } from "react";
import { useUi } from "./lang";
/* a button that asks once before something is deleted */
export function Sure({ label, ask, action }: { label: string; ask: string; action: () => Promise<unknown> }) {
  const { t } = useUi(), [on, set] = useState(false), [busy, go] = useState(false);
  if (!on) return <button type="button" className="danger" onClick={() => set(true)}>{label}</button>;
  return <span className="inline-flex flex-wrap items-center gap-3"><span>{ask}</span><button type="button" className="danger" disabled={busy} onClick={async () => { go(true); try { await action() } finally { go(false); set(false) } }}>{t("Oui, supprimer", "Yes, delete")}</button><button type="button" className="link" onClick={() => set(false)}>{t("Annuler", "Cancel")}</button></span>;
}
export function Copy({ text, label }: { text: string; label: string }) {
  const { t } = useUi(), [ok, set] = useState(false);
  return <button type="button" className="btn quiet" onClick={async () => { try { await navigator.clipboard.writeText(text); set(true); setTimeout(() => set(false), 2000) } catch { prompt(label, text) } }}>{ok ? t("Copié", "Copied") : label}</button>;
}
export function Submit({ children, className = "btn" }: { children: React.ReactNode; className?: string }) { const { pending } = useFormStatus(); return <button className={className} disabled={pending}>{children}</button> }
