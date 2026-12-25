import { redirect } from "next/navigation";
import { Login } from "@/components/access";
import { currentUser } from "@/lib/auth";
import { noUsers } from "@/lib/people";
export default async function Page({ searchParams }: PageProps<"/login">) { if (await noUsers()) redirect("/setup"); if (await currentUser() && !(await searchParams).client_id) redirect("/"); return <Login /> }
