import type { Lang } from "./script";
import { AIS, INFO, type Ai } from "./services";
/* interface texts are written where they are used: t("français", "English") */
export type T = (fr: string, en: string) => string;
export const makeT = (l: Lang): T => (fr, en) => l === "fr" ? fr : en;
export const money = (d: number, l: Lang) => new Intl.NumberFormat(l === "fr" ? "fr-FR" : "en-GB", { style: "currency", currency: "USD", currencyDisplay: "narrowSymbol" }).format(d);
export const day = (d: Date | string, l: Lang) => new Intl.DateTimeFormat(l === "fr" ? "fr-FR" : "en-GB", { day: "numeric", month: "long", timeZone: "Africa/Douala" }).format(new Date(d));
export const ERR: Record<string, [string, string]> = {
  budget_team: ["Le budget du mois est atteint. Un administrateur peut l’augmenter dans Administration, Réglages.", "This month’s budget is used up. An administrator can raise it in Administration, Settings."],
  budget_user: ["Votre limite personnelle du mois est atteinte. Demandez à un administrateur de l’augmenter.", "You have reached your personal limit for this month. Ask an administrator to raise it."],
  nokey: ["Aucune IA n’est branchée. Ajoutez une clé dans Réglages, ou écrivez le script avec Claude.", "No AI is connected. Add a key in Settings, or write the script with Claude."],
  key: ["La clé de l’IA est refusée. Remplacez-la dans Réglages, ou prévenez un administrateur si c’est celle de l’équipe.", "The AI key is refused. Replace it in Settings, or tell an administrator if it is the team’s key."],
  credit: ["Le compte de l’IA n’a plus de crédit. Rechargez-le sur son site, ou choisissez une autre IA dans Réglages.", "The AI account has no credit left. Top it up on its site, or choose another AI in Settings."],
  search: ["Il manque la recherche web pour trouver des sources. Ajoutez une clé Tavily dans Réglages, elle est gratuite.", "Web search is missing, and sources depend on it. Add a Tavily key in Settings, it is free."],
  searchkey: ["La clé de recherche web est refusée. Remplacez-la dans Réglages.", "The web search key is refused. Replace it in Settings."],
  searchquota: ["Les recherches web du mois sont épuisées. Ajoutez une autre clé de recherche dans Réglages.", "This month’s web searches are used up. Add another search key in Settings."],
  model: ["Le modèle choisi n’est pas disponible avec cette clé. Reprenez le modèle conseillé dans Réglages.", "The chosen model is not available with this key. Go back to the recommended model in Settings."],
  keybad: ["Cette clé est refusée. Copiez-la à nouveau en entier.", "This key is refused. Copy it again in full."],
  keyoffline: ["Le service ne répond pas, la clé n’a pas été enregistrée. Réessayez.", "The service is not answering, so the key was not saved. Try again."],
  busy: ["L’IA est saturée, ou la limite gratuite du jour est atteinte. Réessayez plus tard, ou choisissez une autre IA dans Réglages.", "The AI is busy, or today’s free limit is reached. Try again later, or choose another AI in Settings."],
  refused: ["L’IA a refusé ce sujet tel qu’il est formulé. Reformulez le titre ou l’angle.", "The AI declined this subject as worded. Rephrase the title or angle."],
  nosources: ["Pas assez de sources fiables trouvées. Précisez le titre, ou ajoutez vos informations dans les détails.", "Not enough reliable sources were found. Make the title more specific, or add your own facts to the details."],
  late: ["La préparation a pris trop de temps et s’est arrêtée. Réessayez.", "Preparation took too long and stopped. Try again."],
  worker: ["Le service qui fabrique les vidéos n’est pas encore branché.", "The service that makes the videos is not connected yet."],
  render: ["La fabrication de la vidéo a échoué. Votre script est intact : relancez-la.", "Making the video failed. Your script is safe: start it again."],
  contacts: ["Confirmez d’abord que les numéros d’aide ont été vérifiés.", "First confirm that the helpline numbers have been checked."],
  voice: ["Cette voix a été supprimée. Créez un nouveau projet avec une autre voix.", "This voice has been deleted. Create a new project with another voice."],
  sound: ["Cet enregistrement ne convient pas. Il faut entre 8 et 30 secondes de voix claire.", "This recording does not fit. It needs 8 to 30 seconds of clear speech."],
  lastvoice: ["Il faut garder au moins une voix en français.", "At least one French voice must stay."],
  long: ["La vidéo dépasserait 2 min 30. Raccourcissez une ou deux scènes.", "The video would run past 2 min 30. Shorten a scene or two."],
  running: ["Cette vidéo est déjà en préparation.", "This video is already being prepared."],
  image: ["Cette image n’a pas pu être ajoutée. Utilisez un fichier JPEG, PNG ou WebP.", "This image could not be added. Use a JPEG, PNG or WebP file."],
  other: ["Une erreur est survenue. Réessayez.", "Something went wrong. Try again."],
};
export const errText = (c: string | null | undefined, t: T) => { const e = ERR[c ?? ""] ?? ERR.other; return t(e[0], e[1]) };
export const STEP: Record<string, [string, string]> = {
  research: ["Recherche des faits et des sources", "Finding facts and sources"], writing: ["Écriture du script", "Writing the script"], checking: ["Vérification de chaque scène", "Checking every scene"], photos: ["Recherche de vraies photos", "Finding real photos"],
  queue: ["En attente d’une machine", "Waiting for a machine"], voice: ["Enregistrement de la voix", "Recording the voice"], timing: ["Synchronisation des sous-titres", "Timing the subtitles"], frames: ["Animation des scènes", "Animating the scenes"], upload: ["Enregistrement de la vidéo", "Saving the video"],
};
export const STATUS: Record<string, [string, string]> = { new: ["Brouillon", "Draft"], researching: ["Script en cours", "Writing script"], review: ["À vérifier", "To check"], queued: ["Vidéo en cours", "Making video"], rendering: ["Vidéo en cours", "Making video"], done: ["Prête", "Ready"], failed: ["Arrêtée", "Stopped"] };
export const DOMAINS: [string, string, string][] = [["rights", "Droits humains", "Human rights"], ["health", "Santé", "Health"], ["education", "Éducation", "Education"], ["environment", "Environnement et climat", "Environment and climate"], ["economy", "Économie et emploi", "Economy and jobs"], ["agriculture", "Agriculture", "Agriculture"], ["governance", "Gouvernance et citoyenneté", "Governance and citizenship"], ["technology", "Numérique et technologie", "Digital and technology"], ["culture", "Culture et patrimoine", "Culture and heritage"], ["energy", "Énergie", "Energy"], ["migration", "Migration et diaspora", "Migration and diaspora"], ["science", "Sciences", "Science"]];
export const domainName = (id: string, l: Lang) => { const d = DOMAINS.find(x => x[0] === id); return d ? d[l === "fr" ? 1 : 2] : id };
export const monthName = (l: Lang) => new Intl.DateTimeFormat(l === "fr" ? "fr-FR" : "en-GB", { month: "long", year: "numeric" }).format(new Date());
export const kinds = (t: T): [Ai | "runpod", string][] => [...AIS.map(a => [a, INFO[a].name] as [Ai, string]), ["runpod", t("Voix et vidéo", "Voice and video")]];
/* a different example for each domain, so nobody thinks the app is about one subject */
const EX: Record<string, [string, string]> = { rights: ["Que faire quand on vous refuse un acte de naissance ?", "What to do when you are refused a birth certificate"], health: ["Pourquoi le paludisme revient à chaque saison des pluies", "Why malaria returns every rainy season"], education: ["Ce qui pousse les élèves à quitter l’école avant le bac", "What makes pupils leave school early"], environment: ["Pourquoi Douala est inondée chaque année", "Why Douala floods every year"], economy: ["Pourquoi tant de petites entreprises restent informelles", "Why so many small businesses stay informal"], agriculture: ["Qui gagne vraiment de l’argent avec le cacao ?", "Who really makes money from cocoa?"], governance: ["À quoi sert le budget de votre commune ?", "What is your council’s budget for?"], technology: ["Comment les PME peuvent éviter les arnaques en ligne", "How small businesses can avoid online scams"], culture: ["D’où vient le ndop, le tissu des chefferies ?", "Where does ndop, the royal cloth, come from?"], energy: ["Pourquoi le solaire reste rare dans un pays ensoleillé", "Why solar is still rare in a sunny country"], migration: ["Ce que la diaspora envoie, et à quoi cela sert", "What the diaspora sends home, and what it pays for"], science: ["Comment on prévoit une éruption du mont Cameroun", "How an eruption of Mount Cameroon is forecast"] };
export const example = (d: string, l: Lang) => EX[d]?.[l === "fr" ? 0 : 1] ?? (l === "fr" ? "Écrivez le sujet ou la question de la vidéo" : "Write the subject or question of the video");
/* French punctuation never starts a line */
export const nb = (s: string) => s.replace(/ ([?!:;%»])/g, "\u00a0$1").replace(/« /g, "«\u00a0");
