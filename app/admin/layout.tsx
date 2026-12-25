import { theme } from "@/lib/locale";
import type { Metadata } from "next";
import { Side } from "@/components/nav";
import { requireAdmin } from "@/lib/auth";
export const metadata: Metadata = { title: "Administration, Colibri Vidéo" };
export default async function L({ children }: { children: React.ReactNode }) { const u = await requireAdmin(); const look = (await theme()) ?? ""; return <div className="lg:grid lg:grid-cols-[240px_minmax(0,1fr)]"><Side area="admin" admin name={u.name} theme={look} /><main className="min-w-0"><div className="page">{children}</div></main></div> }
