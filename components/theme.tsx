"use client";
import { useState } from "react";
import { setTheme } from "@/app/actions";
import { useUi } from "./lang";
const show = (x: string) => { const r = document.documentElement; if (x) r.dataset.theme = x; else delete r.dataset.theme };
/* light, dark or like the computer; changes at once, then is remembered on this device */
export function Theme({ value }: { value: string }) {
  const { t } = useUi(), [v, set] = useState(value);
  const go = (x: string) => { set(x); show(x); setTheme(x) };
  return <><div className="seg w-full *:flex-1 *:justify-center" role="group" aria-label={t("Apparence", "Appearance")}>{([["light", t("Clair", "Light")], ["dark", t("Sombre", "Dark")], ["", t("Auto", "Auto")]] as const).map(([k, x]) => <button key={k} type="button" aria-pressed={v === k} onClick={() => go(k)}>{x}</button>)}</div><p className="hint mt-1.5">{v ? t("Sur cet appareil seulement.", "On this device only.") : t("Suit le réglage de votre appareil.", "Follows your device’s setting.")}</p></>;
}
