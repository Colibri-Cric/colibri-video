"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { createAuthClient } from "better-auth/react";
import { oauthProviderClient } from "@better-auth/oauth-provider/client";
import { join, setup, signOut } from "@/app/actions";
import { useUi } from "./lang";
import { Mark } from "./mark";
const client = createAuthClient({ plugins: [oauthProviderClient()] });
export function Shell({ title, children }: { title: string; children: React.ReactNode }) { return <main className="grid min-h-dvh content-center justify-items-center bg-mist px-4 py-12"><Mark /><div className="card mt-7 w-full max-w-[410px] p-6 sm:p-8"><h1 className="mb-6 text-[1.4rem]!">{title}</h1>{children}</div></main> }
function F({ id, label, ...p }: { id: string; label: string } & React.InputHTMLAttributes<HTMLInputElement>) { return <div><label className="lab" htmlFor={id}>{label}</label><input id={id} name={id} required className="field" {...p} /></div> }
/* never slip silently into an account left open on this device: it may be someone else's */
export function Already({ name, email }: { name: string; email: string }) {
  const { t } = useUi();
  return <Shell title={t("Un compte est déjà ouvert ici", "An account is already open here")}><p className="font-medium">{name}</p><p className="hint break-all">{email}</p><Link className="btn mt-6 w-full" href="/">{t("Continuer avec ce compte", "Continue with this account")}</Link><form action={signOut}><button className="btn quiet mt-3 w-full">{t("Ce n’est pas moi : changer de compte", "This is not me: switch account")}</button></form></Shell>;
}
export function Login() {
  const { t } = useUi(), [err, setErr] = useState(""), [busy, go] = useState(false);
  return <Shell title={t("Connexion", "Sign in")}><form className="space-y-5" onSubmit={async e => { e.preventDefault(); const f = new FormData(e.currentTarget); go(true); setErr("");
    const { data, error } = await client.signIn.email({ email: String(f.get("email")).trim(), password: String(f.get("password")) });
    if (error) { go(false); setErr(error.status === 429 ? t("Trop d’essais. Attendez une minute.", "Too many attempts. Wait one minute.") : error.status === 401 ? t("Adresse ou mot de passe incorrect.", "Wrong email or password.") : t("Connexion impossible pour le moment. Réessayez.", "Sign-in is not possible right now. Try again.")); return }
    location.href = (data as { url?: string } | null)?.url || "/" }}>
    <F id="email" type="email" autoComplete="username" label={t("Adresse e-mail", "Email address")} /><F id="password" type="password" autoComplete="current-password" label={t("Mot de passe", "Password")} />{err && <p className="wrong" role="alert">{err}</p>}<button className="btn w-full" disabled={busy}>{t("Se connecter", "Sign in")}</button><p className="hint">{t("Mot de passe oublié ? Demandez un nouveau lien à un administrateur.", "Forgot your password? Ask an administrator for a new link.")}</p></form></Shell>;
}
export function Join({ token, email, name, exists }: { token: string; email: string; name: string; exists: boolean }) {
  const { t } = useUi(), [err, setErr] = useState(""), [busy, go] = useState(false);
  return <Shell title={exists ? t("Choisir un nouveau mot de passe", "Choose a new password") : t("Rejoindre l’équipe", "Join the team")}><form className="space-y-5" onSubmit={async e => { e.preventDefault(); const f = new FormData(e.currentTarget); go(true); const r = await join(token, String(f.get("name") ?? ""), String(f.get("password"))); if (r.ok) location.href = "/"; else { go(false); setErr(r.error === "invite" ? t("Ce lien a déjà servi ou n’est plus valable. Si vous avez déjà choisi un mot de passe, connectez-vous.", "This link has already been used or is no longer valid. If you have already chosen a password, sign in.") : t("Enregistrement impossible. Réessayez.", "Could not save. Try again.")) } }}>
    <div><p>{email}</p><p className="hint mt-1">{t("Ce lien ne sert qu’une fois. Ensuite, connectez-vous avec cette adresse et votre mot de passe.", "This link works only once. Afterwards, sign in with this address and your password.")}</p></div>{!exists && <F id="name" label={t("Votre nom", "Your name")} defaultValue={name} maxLength={80} autoComplete="name" />}<F id="password" type="password" minLength={10} maxLength={128} autoComplete="new-password" label={t("Mot de passe (10 caractères au moins)", "Password (at least 10 characters)")} />{err && <p className="wrong" role="alert">{err}</p>}<button className="btn w-full" disabled={busy}>{exists ? t("Enregistrer le mot de passe", "Save the password") : t("Créer mon accès", "Create my access")}</button></form></Shell>;
}
export function Setup() {
  const { t } = useUi(), [err, setErr] = useState(""), [busy, go] = useState(false);
  return <Shell title={t("Premier administrateur", "First administrator")}><form className="space-y-5" onSubmit={async e => { e.preventDefault(); const f = new FormData(e.currentTarget), g = (k: string) => String(f.get(k)); go(true); const r = await setup({ code: g("code"), name: g("name"), email: g("email"), password: g("password") }); if (r.ok) location.href = "/"; else { go(false); setErr(t("Code d’installation incorrect, ou informations incomplètes.", "Wrong setup code, or missing information.")) } }}>
    <F id="code" type="password" autoComplete="off" label={t("Code d’installation (SETUP_CODE)", "Setup code (SETUP_CODE)")} /><F id="name" label={t("Votre nom", "Your name")} autoComplete="name" /><F id="email" type="email" autoComplete="username" label={t("Adresse e-mail", "Email address")} /><F id="password" type="password" minLength={10} autoComplete="new-password" label={t("Mot de passe (10 caractères au moins)", "Password (at least 10 characters)")} />{err && <p className="wrong" role="alert">{err}</p>}<button className="btn w-full" disabled={busy}>{t("Créer l’accès administrateur", "Create the administrator account")}</button></form></Shell>;
}
/* shown when Claude asks to connect to the app */
export function Consent({ id }: { id: string }) {
  const { t } = useUi(), [name, set] = useState(""), [err, setErr] = useState(false), [busy, go] = useState(false);
  useEffect(() => { client.oauth2.publicClient({ query: { client_id: id } }).then(r => set((r.data as { client_name?: string } | null)?.client_name ?? "")) }, [id]);
  const answer = async (accept: boolean) => { go(true); const r = await client.oauth2.consent({ accept }), url = (r.data as { url?: string; redirect_uri?: string } | null); if (r.error || !(url?.url || url?.redirect_uri)) { setErr(true); go(false) } else location.href = (url.url || url.redirect_uri)! };
  return <Shell title={t("Autoriser la connexion ?", "Allow this connection?")}><p>{t(`${name || "Cette application"} pourra préparer des scripts à votre nom dans Colibri Vidéo. Elle ne pourra ni fabriquer ni supprimer de vidéo.`, `${name || "This application"} will be able to prepare scripts in Colibri Vidéo in your name. It cannot make or delete videos.`)}</p>{err && <p className="wrong mt-4" role="alert">{t("La demande a expiré. Recommencez depuis Claude.", "The request has expired. Start again from Claude.")}</p>}<div className="mt-7 flex gap-3"><button className="btn" disabled={busy} onClick={() => answer(true)}>{t("Autoriser", "Allow")}</button><button className="btn quiet" disabled={busy} onClick={() => answer(false)}>{t("Refuser", "Refuse")}</button></div></Shell>;
}
