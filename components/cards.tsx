"use client";
import Link from "next/link";
import { useState } from "react";
import type { Card } from "@/lib/card";
import { day, STATUS } from "@/lib/text";
import { Thumb } from "./frame";
import { useUi } from "./lang";
import { Icon, I } from "./mark";
const DOT: Record<string, string> = { review: "#f0a020", done: "#3ddc84", failed: "#ff6b5e" };
export function Cards({ list }: { list: Card[] }) {
  const { l, t } = useUi(); return <ul className="mt-4 grid grid-cols-1 gap-x-5 gap-y-7 min-[480px]:grid-cols-2 md:grid-cols-3">{list.map(v => <li key={v.id}><Link href={`/v/${v.id}`} className="group block"><Thumb text={v.text} img={v.img} color={v.color}><span className="badge absolute bottom-2.5 right-2.5"><i style={{ background: DOT[v.status] ?? "#7db6ff" }} />{t(...(STATUS[v.status] ?? STATUS.failed))}</span></Thumb><span className="mt-2.5 line-clamp-2 block font-semibold group-hover:text-deep">{v.title}</span><span className="hint">{v.domain}, {day(v.date, l)}</span></Link></li>)}</ul>;
}
export function Library({ list }: { list: Card[] }) {
  const { t } = useUi(), [q, setQ] = useState(""), [f, setF] = useState(""), n = (x: string) => x.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase(), found = list.filter(v => (!f || (f === "done" ? v.status === "done" : v.status !== "done")) && n(v.title + " " + v.domain).includes(n(q.trim())));
  return <><div className="mt-6 flex flex-wrap items-center gap-3"><label className="relative min-w-56 flex-1 sm:max-w-sm"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-soft"><Icon d={I.search} size={18} /></span><input className="field pl-10!" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={t("Rechercher une vidéo", "Search for a video")} aria-label={t("Rechercher une vidéo", "Search for a video")} /></label>
    <div className="seg">{[["", t("Toutes", "All")], ["todo", t("En cours", "In progress")], ["done", t("Prêtes", "Ready")]].map(([k, x]) => <button key={k} aria-pressed={f === k} onClick={() => setF(k)}>{x}</button>)}</div></div>{found.length ? <Cards list={found} /> : <p className="mt-8 text-soft">{t("Aucune vidéo ne correspond.", "No video matches.")}</p>}</>;
}
