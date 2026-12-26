import { redirect } from "next/navigation";
import { Already, Login } from "@/components/access";
import { currentUser } from "@/lib/auth";
import { noUsers } from "@/lib/people";
export default async function Page({ searchParams }: PageProps<"/login">) { if (await noUsers()) redirect("/setup"); const u = await currentUser(); return u && !(await searchParams).client_id ? <Already name={u.name} email={u.email} /> : <Login /> }
