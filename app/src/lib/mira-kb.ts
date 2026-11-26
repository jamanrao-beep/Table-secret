import { api } from "./api";
import * as Store from "./storage";

// Mira's answers live on the server (one copy for the app and the website). The app keeps the last copy it received,
// so she still answers when there is no signal. Until the first download there is only a short list that points people
// to the right place, never made-up details.
export type Entry = {
  id: string;
  q: string; // shown as a suggested question
  keys: string[]; // words or phrases people use; longer phrases count for more
  a: string;
  who?: "manager" | "waiter" | "guest" | "anyone";
  suggest?: boolean;
};

const CACHE_KEY = "ts_help_kb";

const STARTER: Entry[] = [
  { id: "what", q: "What is Table Secret?", keys: ["what is", "about", "table secret"], a: "Table Secret is a QR menu and ordering system for restaurants. Guests scan the QR on their table to order, and your team runs everything from this app.", suggest: true },
  { id: "contact", q: "How do I contact the team?", keys: ["contact", "support", "help", "problem", "not working"], a: "Ask me below. If I can't answer, tap 'Send this to our team' and we will reply by email.", suggest: true },
];

let remote: Entry[] | null = null;
const kb = () => remote ?? STARTER;

// Show the saved copy at once, then refresh it from the server.
export async function loadHelp() {
  try {
    const cached = await Store.getItem(CACHE_KEY);
    if (cached && !remote) remote = JSON.parse(cached);
  } catch {}
  try {
    const d = await api<{ entries: Entry[] }>("/api/help?client=app", { noAuthRedirect: true });
    if (Array.isArray(d.entries) && d.entries.length) {
      remote = d.entries;
      Store.setItem(CACHE_KEY, JSON.stringify(d.entries)).catch(() => {});
    }
  } catch {}
}

const STOP = new Set("a an the is are am to of in on for and or my me i you your it do does can how what why where when which this that with at be as".split(" "));
const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/[^a-z0-9'@ ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

function stem(w: string) {
  return w.length > 4 ? w.replace(/(ing|ed|es|s)$/, "") : w;
}

const tokenSet = (s: string) => new Set(norm(s).split(" ").filter((w) => w && !STOP.has(w)).map(stem));

export type Match = { entry: Entry; score: number };

// Scores every entry: whole phrases found in the question count a lot, single shared words count a little.
export function ask(question: string): Match[] {
  const text = norm(question);
  if (text.length < 2) return [];
  const words = tokenSet(question);
  const out: Match[] = [];
  for (const entry of kb()) {
    let score = 0;
    for (const k of entry.keys) {
      const nk = norm(k);
      if (nk.includes(" ")) {
        // The whole phrase, or every word of it somewhere in the question ("add a dish" finds "add dish").
        const parts = [...tokenSet(nk)];
        if (text.includes(nk)) score += 3 + nk.split(" ").length;
        else if (parts.length > 1 && parts.every((w) => words.has(w))) score += 2 + parts.length;
      } else if (words.has(stem(nk)) || text.includes(` ${nk} `) || text.startsWith(nk + " ") || text.endsWith(" " + nk) || text === nk) {
        score += 2;
      }
    }
    for (const w of tokenSet(entry.q)) if (words.has(w)) score += 0.5;
    if (score > 0) out.push({ entry, score });
  }
  return out.sort((a, b) => b.score - a.score);
}

export function suggestions(who: "manager" | "waiter" | "guest" | "anyone", signedIn: boolean): Entry[] {
  return kb().filter((e) => e.suggest && (!e.who || e.who === "anyone" || e.who === who)).filter((e) => signedIn || e.id !== "addWaiter").slice(0, 8);
}

export const GREETING_RE = /^(hi|hello|hey|hii+|good (morning|evening|afternoon)|namaste|yo|sup)\b/;
export const THANKS_RE = /\b(thanks|thank you|thx|ty|great|awesome|cool|nice)\b/;
