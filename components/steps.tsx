"use client";
import Link from "next/link";
import { useUi } from "./lang";
import { Icon, I } from "./mark";
export function Steps({ at }: { at: number }) {
  const { t } = useUi(); return <ol className="flex items-center gap-2 text-sm font-medium">{[t("Créer", "Create"), t("Vérifier", "Check"), t("Télécharger", "Download")].map((x, i) => <li key={x} aria-current={i === at ? "step" : undefined} className={`flex items-center gap-2 ${i === at ? "" : "text-soft"}`}>{i > 0 && <span className="h-px w-6 bg-line" aria-hidden />}<span className={`grid size-6 place-items-center rounded-full text-xs font-semibold ${i < at ? "bg-wash text-deep" : i === at ? "bg-blue text-white" : "bg-press"}`}>{i < at ? <Icon d={I.check} size={14} /> : i + 1}</span>{x}</li>)}</ol>;
}
/* the bar above one video: back, its name, where we are, the next action */
export function TopBar({ title, at, note, children }: { title: string; at: number; note?: React.ReactNode; children?: React.ReactNode }) {
  const { t } = useUi(); return <header className="sticky top-0 z-20 flex h-[60px] items-center gap-3 border-b border-line bg-card px-3 sm:px-4"><Link href="/videos" className="icon" aria-label={t("Retour à mes vidéos", "Back to my videos")}><Icon d={I.prev} /></Link><p className="min-w-0 truncate font-semibold">{title}</p><span className="hint shrink-0 max-md:hidden" aria-live="polite">{note}</span><div className="mx-auto shrink-0 px-4 max-xl:hidden"><Steps at={at} /></div><div className="flex shrink-0 items-center gap-2 max-xl:ml-auto">{children}</div></header>;
}
