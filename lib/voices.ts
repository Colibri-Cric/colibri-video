import type { Lang } from "./script";
/* The 15 approved voices. English is offered only for the five voices tested in English. */
type V = { id: string; name: string; woman: boolean; fr: string; en: string; langs: Lang[]; credit?: string };
const both: Lang[] = ["fr", "en"], fr: Lang[] = ["fr"];
const NG = "WAXAL (Google), CC BY-SA 4.0", CI = "WAXAL (Google), CC BY 4.0";
export const VOICES: V[] = [
  { id: "essomba", name: "Essomba", woman: false, fr: "Cameroun", en: "Cameroon", langs: both },
  { id: "ngono", name: "Ngono", woman: true, fr: "Cameroun", en: "Cameroon", langs: both },
  { id: "fotso", name: "Fotso", woman: false, fr: "Cameroun", en: "Cameroon", langs: both },
  { id: "nadege", name: "Nadège", woman: true, fr: "Cameroun", en: "Cameroon", langs: fr },
  { id: "tunde", name: "Tunde", woman: false, fr: "Nigeria", en: "Nigeria", langs: both, credit: NG },
  { id: "amara", name: "Amara", woman: true, fr: "Nigeria", en: "Nigeria", langs: both, credit: NG },
  { id: "kouadio", name: "Kouadio", woman: false, fr: "Côte d’Ivoire", en: "Ivory Coast", langs: fr, credit: CI },
  { id: "aya", name: "Aya", woman: true, fr: "Côte d’Ivoire", en: "Ivory Coast", langs: fr, credit: CI },
  { id: "ondo", name: "Ondo", woman: false, fr: "Gabon", en: "Gabon", langs: fr },
  { id: "kabongo", name: "Kabongo", woman: false, fr: "RD Congo", en: "DR Congo", langs: fr },
  { id: "mahamat", name: "Mahamat", woman: false, fr: "Tchad", en: "Chad", langs: fr },
  { id: "loic", name: "Loïc", woman: false, fr: "Martinique", en: "Martinique", langs: fr },
  { id: "solene", name: "Solène", woman: true, fr: "Guadeloupe", en: "Guadeloupe", langs: fr },
  { id: "ludovic", name: "Ludovic", woman: false, fr: "La Réunion", en: "Réunion", langs: fr },
  { id: "gaetan", name: "Gaëtan", woman: false, fr: "Guyane", en: "French Guiana", langs: fr },
];
export const voiceOk = (id: string, l: Lang) => VOICES.some(v => v.id === id && v.langs.includes(l));
export const voiceCredit = (id: string) => VOICES.find(v => v.id === id)?.credit;
