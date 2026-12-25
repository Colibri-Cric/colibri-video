import { nb } from "@/lib/text";
import type { Scene, Script } from "@/lib/script";
const big = (n: number, l: string) => new Intl.NumberFormat(l === "fr" ? "fr-FR" : "en-GB", { maximumFractionDigits: 1 }).format(n);
export function frameText(s: Scene, l: string) {
  if (s.kind === "cta") return l === "fr" ? "Suivre, aimer, partager" : "Follow, like, share";
  if (s.kind === "number") return `${big(s.value, l)}${s.unit ? `\u00a0${s.unit}` : ""}`;
  if (s.kind === "contacts") return s.items.map(i => i.label).join(", ") || s.headline;
  return s.headline || s.items[0]?.label || s.text.split(/[.?!]/)[0];
}
export const cover = (s: Script | null, title: string, l: string) => { const k = s?.scenes[0]; return { text: k ? frameText({ ...k, kind: "title" }, l) || title : title, img: s?.scenes.find(x => x.images.length)?.images[0]?.path } };
/* a vertical still shown on a wide card, as video libraries do */
export function Thumb({ text, img, color, children }: { text: string; img?: string; color: string; children?: React.ReactNode }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <span className="thumb" style={{ "--b": color } as React.CSSProperties}>{img && <img src={`/api/files/${img}`} alt="" loading="lazy" />}<Frame text={text} img={img} color={color} />{children}</span>;
}
/* a still of the video, light enough to show many at once */
export function Frame({ text, img, color, className = "" }: { text: string; img?: string; color: string; className?: string }) {
  return <span className={`frame ${className}`} style={{ "--b": color } as React.CSSProperties} aria-hidden>{img &&
    // eslint-disable-next-line @next/next/no-img-element
    <><img src={img.startsWith("blob:") ? img : `/api/files/${img}`} alt="" loading="lazy" /><i /></>}<b>{nb(text)}</b></span>;
}
