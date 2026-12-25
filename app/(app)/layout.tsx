import { theme } from "@/lib/locale";
import { requireUser } from "@/lib/auth";
import { Side } from "@/components/nav";
export default async function L({ children }: { children: React.ReactNode }) { const u = await requireUser(); const look = (await theme()) ?? ""; return <div className="lg:grid lg:grid-cols-[240px_minmax(0,1fr)]"><Side area="studio" admin={u.role === "admin"} name={u.name} theme={look} /><main className="min-w-0">{children}</main></div> }
