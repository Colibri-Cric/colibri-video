import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Setup } from "@/components/access";
import { noUsers } from "@/lib/people";
export default async function Page() { await connection(); if (!await noUsers()) redirect("/login"); return <Setup /> }
