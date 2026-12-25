import Link from "next/link";
import { ui } from "@/lib/locale";
export default async function NotFound() { const { t } = await ui(); return <main className="mx-auto max-w-md px-5 py-[14vh]"><h1>{t("Page introuvable", "Page not found")}</h1><p className="mt-4">{t("Cette page n’existe pas, ou elle appartient à une autre personne.", "This page does not exist, or it belongs to someone else.")}</p><p className="mt-5"><Link className="btn" href="/">{t("Revenir à l’accueil", "Go to the home page")}</Link></p></main> }
