/* the AI services the app can use; safe to import in the browser */
export const AIS = ["gemini", "deepseek", "mistral", "anthropic", "openai"] as const;
export type Ai = (typeof AIS)[number];
export const SERVICES = [...AIS, "tavily"] as const;
export type Service = (typeof SERVICES)[number];
export const isAi = (s: string): s is Ai => (AIS as readonly string[]).includes(s);
type I = { name: string; site: string; url: string; hint: [string, string] };
export const INFO: Record<Service, I> = {
  gemini: { name: "Gemini", site: "Google AI Studio", url: "https://aistudio.google.com/apikey", hint: ["Offre gratuite, avec un nombre de demandes limité par jour. À compléter avec Tavily.", "Free plan, with a limited number of requests a day. Needs Tavily too."] },
  deepseek: { name: "DeepSeek", site: "platform.deepseek.com", url: "https://platform.deepseek.com/api_keys", hint: ["Payant à l’usage. Fait aussi la recherche web.", "Pay as you go. Also does the web search."] },
  mistral: { name: "Mistral", site: "console.mistral.ai", url: "https://console.mistral.ai/api-keys", hint: ["Payant à l’usage. À compléter avec Tavily.", "Pay as you go. Needs Tavily too."] },
  anthropic: { name: "Claude", site: "platform.claude.com", url: "https://platform.claude.com/settings/keys", hint: ["Payant à l’usage, à part de l’abonnement Claude.", "Pay as you go, separate from the Claude subscription."] },
  openai: { name: "OpenAI", site: "platform.openai.com", url: "https://platform.openai.com/api-keys", hint: ["Payant à l’usage, à part de l’abonnement ChatGPT.", "Pay as you go, separate from the ChatGPT subscription."] },
  tavily: { name: "Tavily", site: "app.tavily.com", url: "https://app.tavily.com", hint: ["Recherche web. 1 000 recherches gratuites par mois, une vidéo en utilise 6 au plus.", "Web search. 1,000 free searches a month, one video uses 6 at most."] },
};
/* these two cannot search the web in the way the app needs: they rely on Tavily or DeepSeek */
export const needsSearch = (a: Ai) => a === "gemini" || a === "mistral";
/* models a person may choose to write and check scripts; the first one is the advice. means = what the choice implies, shown beside it. hold = dollars set aside while a script is written */
type Two = [string, string];
export type Model = { id: string; name: string; hint: Two; means: Two; hold: number; paid?: true };
const M = (id: string, name: string, hint: Two, means: Two, hold = .35, paid?: true): Model => ({ id, name, hint, means, hold, ...(paid ? { paid } : {}) });
const BEST: Two = ["conseillé", "recommended"], CHEAP: Two = ["le moins cher", "cheapest"], TOP: Two = ["le plus puissant", "most powerful"];
const GOOD: Two = ["Bon équilibre entre qualité et prix.", "A good balance of quality and price."], PLAIN: Two = ["Textes plus simples et plus d’erreurs possibles : relisez avec plus d’attention.", "Plainer writing and more possible mistakes: check it more carefully."], STRONG: Two = ["Meilleur sur les sujets complexes, mais plus cher.", "Better on complex subjects, but costs more."], MAX: Two = ["Pour les sujets les plus difficiles. Plus lent, et le budget part vite.", "For the hardest subjects. Slower, and the budget goes fast."];
export const MODELS: Record<Ai, Model[]> = {
  gemini: [M("gemini-helium", "Gemini Helium", BEST, GOOD), M("gemini-3.8-flash", "Gemini 3.8 Flash", ["autre choix équilibré", "another balanced choice"], GOOD), M("gemini-3.5-flash-lite", "Gemini 3.5 Flash-Lite", CHEAP, PLAIN), M("gemini-4-neon", "Gemini Neon", ["plus puissant", "more powerful"], STRONG, .7, true), M("gemini-4-carbon", "Gemini Carbon", TOP, STRONG, .9, true)],
  deepseek: [M("deepseek-v4-pro", "DeepSeek V4 Pro", BEST, GOOD), M("deepseek-flash", "DeepSeek Flash", CHEAP, PLAIN)],
  mistral: [M("mistral-large-latest", "Mistral Large", BEST, GOOD), M("mistral-small-latest", "Mistral Small", CHEAP, PLAIN)],
  anthropic: [M("claude-sonnet-5-6", "Claude Sonnet 5.6", BEST, GOOD), M("claude-haiku-5-5", "Claude Haiku 5.5", CHEAP, PLAIN), M("claude-opus-5-6", "Claude Opus 5.6", ["plus puissant", "more powerful"], STRONG, .7), M("claude-fable-5-2", "Claude Fable 5.2", TOP, MAX, 1.4)],
  openai: [M("gpt-6.2-sol", "GPT-6.2 Sol", BEST, GOOD), M("gpt-6.1-terra", "GPT-6.1 Terra", ["moins cher", "cheaper"], ["Écrit bien, un peu moins solide sur les sujets complexes.", "Writes well, a little weaker on complex subjects."]), M("gpt-6-luna", "GPT-6 Luna", CHEAP, PLAIN), M("gpt-6.3-astra", "GPT-6.3 Astra", TOP, MAX, 1.4)],
};
/* a free Gemini key cannot use the paid models */
export const modelsFor = (a: Ai, free: boolean) => MODELS[a].filter(m => !free || !m.paid);
export const modelOf = (a: Ai, id: string | undefined, free: boolean) => { const l = modelsFor(a, free); return l.find(m => m.id === id) ?? l[0] };
export const modelName = (a: Ai, id: string) => MODELS[a].find(m => m.id === id)?.name ?? INFO[a].name;
