import { Join, Shell } from "@/components/access";
import { ui } from "@/lib/locale";
import { readInvite } from "@/lib/people";
export const metadata = { referrer: "no-referrer" as const };
export default async function Page({ params }: PageProps<"/invite/[token]">) { const { token } = await params, i = await readInvite(token), { t } = await ui(); return i ? <Join token={token} {...i} /> : <Shell title={t("Ce lien ne fonctionne plus", "This link no longer works")}><p>{t("Il a déjà servi ou a expiré. Demandez un nouveau lien à un administrateur.", "It has been used or has expired. Ask an administrator for a new link.")}</p></Shell> }
