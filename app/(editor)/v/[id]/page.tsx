import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteFile, deleteVideo } from "@/app/actions";
import { Copy, Sure } from "@/components/bits";
import { Editor } from "@/components/editor";
import { cover, Frame } from "@/components/frame";
import { Icon, I } from "@/components/mark";
import { TopBar } from "@/components/steps";
import { Retry, Waiting } from "@/components/waiting";
import { requireUser } from "@/lib/auth";
import { choose } from "@/lib/keys";
import { ui } from "@/lib/locale";
import { sourceName, type Lang, type Speed } from "@/lib/script";
import { day, money, nb } from "@/lib/text";
import { brandOf, costOf, credits, getVideo, sync } from "@/lib/videos";
export const maxDuration = 300;
export default async function Page({ params, searchParams }: PageProps<"/v/[id]">) {
  const u = await requireUser(), { l, t } = await ui(), found = await getVideo((await params).id, u); if (!found) notFound();
  const v = await sync(found), edit = "edit" in await searchParams, ready = v.status === "done" && v.videoPath && !edit, still = async (text = v.title, img?: string) => <Frame text={text} img={img} color={(await brandOf(v)).color} className="phone" />;
  if (v.status === "researching") return <Waiting id={v.id} title={nb(v.title)} kind="script" first={{ step: v.step, progress: 0 }}>{await still()}</Waiting>;
  if (["queued", "rendering"].includes(v.status)) { const k = cover(v.script, v.title, v.lang); return <Waiting id={v.id} title={nb(v.title)} kind="video" first={{ step: v.step, progress: v.progress }}>{await still(k.text, k.img)}</Waiting> }
  const ai = v.script ? null : await choose(v.userId), why = ai === "key" ? "nokey" : ai === "search" ? ai : v.error; // say now what is missing
  if (!v.script) return <><TopBar title={nb(v.title)} at={1} /><div className="page max-w-2xl!"><Retry id={v.id} title={v.title} details={v.details} error={why} /><p className="mt-8"><Sure label={t("Supprimer ce projet", "Delete this project")} ask={t("Supprimer ce projet et ses images ?", "Delete this project and its images?")} action={deleteVideo.bind(null, v.id)} /></p></div></>;
  const c = await credits(v);
  if (!ready) return <Editor key={v.id} v={{ id: v.id, title: v.title, lang: v.lang as Lang, voice: v.voice, speed: v.speed as Speed, script: v.script, sources: v.sources, timing: v.timing, error: v.error, hasVideo: !!v.videoPath }} brand={await brandOf(v)} authors={c.short} />;
  const used = new Set(v.script.scenes.flatMap(s => s.sources)), src = v.sources.filter(s => used.has(s.n)), cost = await costOf(v.id), url = `/api/files/${v.videoPath}`;
  const tags = v.script.hashtags.filter(Boolean).join(" "), creditText = [...c.full, src.length ? `Sources${l === "fr" ? " " : ""}: ${src.map(sourceName).join(" ; ")}` : ""].filter(Boolean).join("\n"), left = v.expiresAt ? Math.ceil((v.expiresAt.getTime() - new Date().getTime()) / 864e5) : 99;
  return <><TopBar title={nb(v.title)} at={2}><Link className="btn quiet" href={`/v/${v.id}?edit=1`}>{t("Modifier", "Edit")}</Link></TopBar>
    <div className="editor flip"><section className="canvas big"><div className="phone lg:h-[min(calc(100dvh-110px),820px)]!"><video src={url} controls playsInline preload="metadata" /></div></section>
      <section className="space-y-7 border-line p-5 pb-12 lg:border-l lg:p-7"><div><h1>{t("Votre vidéo est prête", "Your video is ready")}</h1>{v.error && <p className="wrong mt-4">{t("La nouvelle version n’a pas pu être fabriquée. Voici la précédente.", "The new version could not be made. This is the previous one.")}</p>}
        <a className="btn mt-5 min-h-12! w-full text-base" href={`${url}?dl=1`} download={`${v.title.replace(/[^\p{L}\p{N}]+/gu, "-").slice(0, 60)}.mp4`}><Icon d={I.get} />{t("Télécharger la vidéo", "Download the video")}</a>
        {v.expiresAt && <p className={`mt-3 ${left <= 3 && !v.downloadedAt ? "note" : "hint"}`}>{t(`Gardée jusqu’au ${day(v.expiresAt, l)}. Le script est conservé ensuite.`, `Kept until ${day(v.expiresAt, l)}. The script is kept after that.`)}</p>}</div>
        <div><div className="mb-2 flex items-center justify-between gap-3"><h2>{t("Texte de publication", "Post text")}</h2><Copy text={`${v.script.caption}\n\n${tags}`} label={t("Copier", "Copy")} /></div><div className="card p-4"><p className="whitespace-pre-wrap">{v.script.caption}</p><p className="mt-2 break-words text-deep">{tags}</p></div></div>
        <div><div className="mb-2 flex items-center justify-between gap-3"><h2>{t("Crédits à publier", "Credits to publish")}</h2><Copy text={creditText} label={t("Copier", "Copy")} /></div><p className="card max-h-44 overflow-y-auto whitespace-pre-wrap break-words p-4 text-sm text-soft" tabIndex={0}>{creditText}</p></div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-sm"><span className="text-soft">{t(`Coût : ${money(cost.ai + cost.video, l)}`, `Cost: ${money(cost.ai + cost.video, l)}`)}</span><Sure label={t("Supprimer la vidéo", "Delete the video")} ask={t("Supprimer le fichier ? Le script est conservé.", "Delete the file? The script is kept.")} action={deleteFile.bind(null, v.id)} /></div></section></div></>;
}
