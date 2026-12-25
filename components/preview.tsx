"use client";
import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import type { Doc } from "@/lib/compile";
/* The real video engine in a phone frame: what is seen here is what the final video shows. */
export type Player = { play: (from: number, to: number) => void; seek: (t: number) => void };
export function Preview({ doc, t = 0, title, onEnd, ref }: { doc: Doc; t?: number; title: string; onEnd?: () => void; ref?: Ref<Player> }) {
  const f = useRef<HTMLIFrameElement>(null), up = useRef(false), last = useRef({ doc, t }), end = useRef(onEnd);
  const send = (m: object) => f.current?.contentWindow?.postMessage(m, location.origin);
  useEffect(() => { end.current = onEnd; last.current = { doc, t } });
  useEffect(() => {
    const on = (e: MessageEvent) => { if (e.source !== f.current?.contentWindow) return; if (e.data?.engine === "loaded") { up.current = true; send({ engine: "doc", ...last.current }) } if (e.data?.engine === "ended") end.current?.() };
    addEventListener("message", on); if (f.current && !f.current.src) f.current.src = "/engine/index.html"; return () => removeEventListener("message", on);
  }, []);
  useEffect(() => { if (!up.current) return; const k = setTimeout(() => send({ engine: "doc", doc, t }), 350); return () => clearTimeout(k) }, [doc]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (up.current) send({ engine: "seek", t }) }, [t]);
  useImperativeHandle(ref, () => ({ play: (from, to) => send({ engine: "play", from, to }), seek: t => send({ engine: "seek", t }) }));
  return <div className="phone"><iframe ref={f} title={title} tabIndex={-1} /></div>;
}
