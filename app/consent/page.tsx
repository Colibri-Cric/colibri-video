import { Consent } from "@/components/access";
import { requireUser } from "@/lib/auth";
export default async function Page({ searchParams }: PageProps<"/consent">) { await requireUser(); return <Consent id={String((await searchParams).client_id ?? "")} /> }
