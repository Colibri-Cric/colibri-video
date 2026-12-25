import type { Metadata } from "next";
import { Figtree } from "next/font/google";
import { theme, ui } from "@/lib/locale";
import { Lang } from "@/components/lang";
import "./globals.css";
const font = Figtree({ subsets: ["latin", "latin-ext"], variable: "--font-ui" });
export const metadata: Metadata = { title: "Colibri Vidéo", description: "Vidéos courtes de l’équipe", robots: { index: false, follow: false } };
export default async function Root({ children }: LayoutProps<"/">) { const { l } = await ui(), x = await theme(); return <html lang={l} data-theme={x} className={font.variable}><body><Lang l={l}>{children}</Lang></body></html> }
