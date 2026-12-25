"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { setLang, signOut } from "@/app/actions";
import { useUi } from "./lang";
import { Icon, I, Mark } from "./mark";
import { Theme } from "./theme";
const close = () => document.getElementById("moi")?.hidePopover();
type L = [string, string, string];
/* one frame for both places; the administration has its own menu and never mixes with the studio */
export function Side({ admin, name, area, theme }: { theme: string; admin: boolean; name: string; area: "studio" | "admin" }) {
  const { l, t } = useUi(), p = usePathname(), studio = area === "studio";
  const links: L[] = studio ? [["/", t("Créer", "Create"), I.create], ["/videos", t("Mes vidéos", "My videos"), I.videos], ["/brands", t("Marques", "Brands"), I.brand], ["/settings", t("Réglages", "Settings"), I.gear]] : [["/admin", t("Vue d’ensemble", "Overview"), I.chart], ["/admin/people", t("Membres", "Members"), I.people], ["/admin/videos", t("Vidéos", "Videos"), I.videos], ["/admin/voices", t("Voix", "Voices"), I.mic], ["/admin/settings", t("Réglages", "Settings"), I.gear]];
  const on = (h: string) => h === "/" || h === "/admin" ? p === h : p.startsWith(h), me = <button popoverTarget="moi" aria-label={t(`Compte de ${name}`, `${name}’s account`)} className="flex items-center gap-3 rounded-[9px] text-left font-medium lg:w-full lg:p-2 lg:hover:bg-press"><span className="grid size-9 shrink-0 place-items-center rounded-full bg-pick font-semibold text-deep">{name.trim()[0]?.toUpperCase()}</span><span className="min-w-0 flex-1 truncate max-lg:hidden">{name}</span></button>;
  return <><aside className="sticky top-0 z-20 flex items-center gap-3 border-b border-line bg-mist px-4 max-lg:h-[60px] lg:h-dvh lg:flex-col lg:items-stretch lg:gap-0 lg:border-b-0 lg:border-r lg:p-4">
    {studio ? <Link href="/" className="lg:px-2 lg:pb-6 lg:pt-1"><Mark /></Link> : <div className="lg:pb-6"><Link href="/" className="side -ml-1 text-soft! max-lg:px-2 lg:ml-0"><Icon d={I.prev} size={18} />{t("Retour au studio", "Back to the studio")}</Link><p className="mt-3 px-3 text-lg font-semibold max-lg:hidden">Administration</p></div>}
    <nav className="space-y-1 max-lg:hidden">{links.map(([h, x, d]) => <Link key={h} href={h} className="side" aria-current={on(h) ? "page" : undefined}><Icon d={d} />{x}</Link>)}</nav>
    <div className="ml-auto lg:ml-0 lg:mt-auto">{studio && admin && <Link href="/admin" className="side mb-2 max-lg:hidden"><Icon d={I.shield} />Administration</Link>}{me}</div></aside>
    <nav className="fixed inset-x-0 bottom-0 z-20 grid auto-cols-fr grid-flow-col border-t border-line bg-card pb-[env(safe-area-inset-bottom)] lg:hidden">{links.map(([h, x, d]) => <Link key={h} href={h} aria-current={on(h) ? "page" : undefined} className={`grid min-h-15 content-center justify-items-center gap-0.5 text-center text-xs leading-tight font-medium ${on(h) ? "text-deep" : "text-soft"}`}><Icon d={d} size={22} />{x}</Link>)}</nav>
    <div id="moi" popover="auto" className="menu m-0 w-68 max-lg:inset-auto max-lg:right-3 max-lg:top-[64px] lg:inset-auto lg:bottom-[76px] lg:left-4" onClick={e => { if ((e.target as Element).closest("a")) close() }}><p className="truncate px-2.5 py-2 font-semibold">{name}</p>
      <Link className="opt" href="/usage">{t("Ma consommation", "My usage")}</Link>{admin && <Link className="opt" href={studio ? "/admin" : "/"}>{studio ? "Administration" : t("Retour au studio", "Back to the studio")}</Link>}<button className="opt" lang={l === "fr" ? "en" : "fr"} onClick={() => { close(); setLang(l === "fr" ? "en" : "fr") }}>{l === "fr" ? "Use in English" : "Utiliser en français"}</button><div className="px-2.5 py-2"><p className="hint mb-1.5">{t("Apparence", "Appearance")}</p><Theme value={theme} /></div><button className="opt" onClick={() => signOut()}>{t("Se déconnecter", "Sign out")}</button></div></>;
}
