import { z } from "zod";
import type { RecallNotice } from "./notice";
import { isStrongModel, looksLikeFood, normalizeName } from "./normalize";
import type { ReceiptItem } from "./schema";
import { rankMatches, type RecallMatch } from "./match";

export const CPSC_BASE = "https://www.saferproducts.gov/RestWebServices/Recall";
export const FDA_FOOD_BASE = "https://api.fda.gov/food/enforcement.json";

const TIMEOUT_MS = 8000;
const RETRIES = 2;
const RETRY_BASE_MS = 300;
const CACHE_TTL_MS = 60 * 60 * 1000;
const CACHE_MAX = 300;
const MAX_QUERIES_PER_ITEM = 3;
const FDA_LIMIT = 15;

export interface RecallDeps {
  readonly signal?: AbortSignal;
  readonly fetchImpl?: typeof fetch;
  readonly now?: () => number;
  readonly sleep?: (ms: number) => Promise<void>;
}

const cache = new Map<string, { at: number; value: unknown }>();
export function clearRecallCache(): void { cache.clear(); }

/** Only plain tokens ever reach an upstream query string. */
export function sanitizeQuery(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9 -]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
}

async function getJson(url: string, deps: RecallDeps): Promise<unknown> {
  deps.signal?.throwIfAborted();
  const now = deps.now ?? Date.now;
  const hit = cache.get(url);
  if (hit && now() - hit.at < CACHE_TTL_MS) return hit.value;
  const doFetch = deps.fetchImpl ?? fetch;
  const sleep = deps.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  let lastError: unknown;
  for (let attempt = 0; attempt <= RETRIES; attempt++) {
    try {
      const res = await doFetch(url, { signal: deps.signal ? AbortSignal.any([deps.signal, AbortSignal.timeout(TIMEOUT_MS)]) : AbortSignal.timeout(TIMEOUT_MS), headers: { accept: "application/json" }, redirect: "error", cache: "no-store" });
      // A 404 from openFDA means "no results"; treat as an empty answer, not a failure.
      if (res.status === 404 && url.startsWith(FDA_FOOD_BASE)) return { results: [] };
      if (res.status >= 500 || res.status === 429) throw new Error(`upstream ${res.status}`);
      if (!res.ok) throw new Error(`upstream-terminal ${res.status}`);
      const value: unknown = await res.json();
      if (url.startsWith(CPSC_BASE) ? !Array.isArray(value) || !value.every((r) => CpscRecall.safeParse(r).success) : !FdaResponse.safeParse(value).success) throw new Error("upstream-invalid-response");
      if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string);
      cache.set(url, { at: now(), value });
      return value;
    } catch (e) {
      lastError = e;
      deps.signal?.throwIfAborted();
      if (e instanceof Error && e.message.startsWith("upstream-terminal")) throw e;
      if (attempt < RETRIES) await sleep(RETRY_BASE_MS * 2 ** attempt);
    }
  }
  throw lastError instanceof Error ? lastError : new Error("recall lookup failed");
}

const name = z.object({ Name: z.string().optional() }).passthrough();
const CpscRecall = z.object({
  RecallNumber: z.string().optional(), RecallID: z.union([z.number(), z.string()]).optional(),
  RecallDate: z.string().optional(), Title: z.string().min(1), Description: z.string().optional(), URL: z.string().optional(),
  Products: z.array(z.object({ Name: z.string().optional(), Description: z.string().optional(), Model: z.string().optional() }).passthrough()).optional(),
  Manufacturers: z.array(name).optional(), Importers: z.array(name).optional(), Distributors: z.array(name).optional(), Retailers: z.array(name).optional(),
  Hazards: z.array(name).optional(), RemedyOptions: z.array(z.object({ Option: z.string().optional() }).passthrough()).optional(),
  Remedies: z.array(name).optional(), ProductUPCs: z.array(z.object({ UPC: z.string().optional() }).passthrough()).optional(),
}).passthrough();

const isOfficial = (u: string | undefined, hosts: readonly string[]) => {
  try { return !!u && new URL(u).protocol === "https:" && hosts.some((h) => new URL(u).hostname === h || new URL(u).hostname.endsWith(`.${h}`)); } catch { return false; }
};

export function mapCpsc(raw: unknown): RecallNotice[] {
  const list = z.array(z.unknown()).safeParse(raw);
  if (!list.success) return [];
  const out: RecallNotice[] = [];
  for (const entry of list.data) {
    const p = CpscRecall.safeParse(entry);
    if (!p.success) continue;
    const r = p.data;
    const title = r.Title?.trim();
    const id = r.RecallNumber ?? (r.RecallID !== undefined ? String(r.RecallID) : undefined);
    // Only link to cpsc.gov, never to a URL supplied inside upstream data from elsewhere.
    if (!title || !id || !isOfficial(r.URL, ["cpsc.gov"])) continue;
    const products = r.Products ?? [];
    out.push({
      source: "cpsc", id, title, url: r.URL as string,
      publishedOn: (r.RecallDate ?? "").slice(0, 10),
      hazard: r.Hazards?.[0]?.Name ?? null,
      remedy: r.RemedyOptions?.[0]?.Option ?? r.Remedies?.[0]?.Name ?? null,
      productNames: products.map((x) => x.Name ?? "").filter(Boolean),
      firms: [...(r.Manufacturers ?? []), ...(r.Importers ?? []), ...(r.Distributors ?? []), ...(r.Retailers ?? [])].map((x) => x.Name ?? "").filter(Boolean),
      text: [title, r.Description ?? "", ...products.flatMap((x) => [x.Name ?? "", x.Description ?? "", x.Model ?? ""])].join(" ").slice(0, 4000),
      upcs: (r.ProductUPCs ?? []).map((u) => u.UPC ?? "").filter(Boolean),
      codeInfo: null,
    });
  }
  return out;
}

const FdaResponse = z.object({ results: z.array(z.record(z.string(), z.unknown())) }).passthrough();
const str = (v: unknown) => (typeof v === "string" ? v : "");

// Avoid creating an apparent barcode by cutting a longer token at the output limit.
function boundedCodeInfo(value: string): string {
  const prefix = value.slice(0, 1000);
  return /[a-z0-9]/i.test(value.charAt(1000)) ? prefix.replace(/[a-z0-9]+$/i, "") : prefix;
}

export function mapFda(raw: unknown): RecallNotice[] {
  const p = FdaResponse.safeParse(raw);
  if (!p.success) return [];
  return (p.data.results ?? []).flatMap((r): RecallNotice[] => {
    const id = str(r.recall_number);
    const desc = str(r.product_description);
    const d = str(r.report_date);
    if (!id || !desc || d.length !== 8) return [];
    return [{
      source: "fda", id, title: `${str(r.recalling_firm) || "FDA recall"}: ${desc.slice(0, 90)}`,
      // openFDA records carry no per-notice page; link to the official enforcement report search.
      url: "https://www.accessdata.fda.gov/scripts/ires/index.cfm",
      publishedOn: `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`,
      hazard: str(r.reason_for_recall).slice(0, 300) || null, remedy: null,
      productNames: [desc], firms: [str(r.recalling_firm)].filter(Boolean),
      text: `${desc} ${str(r.reason_for_recall)}`.slice(0, 4000), upcs: [], codeInfo: boundedCodeInfo(str(r.code_info)) || null,
    }];
  });
}

export interface CpscQuery { readonly param: "RecallTitle" | "ProductName" | "ProductModel" | "UPC"; readonly value: string }

/** Up to three queries per item: the brand against titles, and product words against product names. */
export function queriesFor(item: Pick<ReceiptItem, "name" | "model" | "upc">): CpscQuery[] {
  const n = normalizeName(item.name);
  const out: CpscQuery[] = [];
  // Search identifiers before generic product words, within the same three-query budget.
  if (isStrongModel(item.model)) out.push({ param: "ProductModel", value: sanitizeQuery(item.model) });
  if (item.upc) out.push({ param: "UPC", value: item.upc });
  if (n.brand) out.push({ param: "RecallTitle", value: sanitizeQuery(n.brand) });
  const nouns = n.nouns.filter((t) => t.length >= 3);
  if (nouns.length >= 2) out.push({ param: "ProductName", value: sanitizeQuery(nouns.slice(0, 2).join(" ")) });
  const longest = [...nouns].sort((a, b) => b.length - a.length)[0];
  if (longest) out.push({ param: "ProductName", value: sanitizeQuery(longest) });
  const seen = new Set<string>();
  return out.filter((q) => q.value.length >= 3 && !seen.has(q.param + q.value) && seen.add(q.param + q.value)).slice(0, MAX_QUERIES_PER_ITEM);
}

export type RecallLookup =
  | { readonly status: "ok"; readonly matches: readonly RecallMatch[]; readonly checked: readonly string[]; readonly partial: boolean }
  | { readonly status: "unavailable"; readonly reason: string }
  | { readonly status: "skipped"; readonly reason: string };

export async function lookupRecalls(item: ReceiptItem, deps: RecallDeps = {}): Promise<RecallLookup> {
  const queries = queriesFor(item);
  if (queries.length === 0) return { status: "skipped", reason: "The item name is too short to search. Add the brand and product type." };

  const jobs: { source: string; run: () => Promise<RecallNotice[]> }[] = queries.map((q) => ({
    source: "CPSC",
    run: async () => mapCpsc(await getJson(`${CPSC_BASE}?format=json&${q.param}=${encodeURIComponent(q.value)}`, deps)),
  }));
  if (looksLikeFood(item.name) || item.upc) {
    const phrase = item.upc ?? sanitizeQuery(normalizeName(item.name).tokens.slice(0, 3).join(" "));
    if (phrase.length >= 3) {
      const url = `${FDA_FOOD_BASE}?search=${encodeURIComponent(item.upc ? `code_info:"${phrase}"` : `product_description:"${phrase}"`)}&sort=report_date:desc&limit=${FDA_LIMIT}`;
      jobs.push({ source: "FDA food", run: async () => mapFda(await getJson(url, deps)) });
    }
  }

  const settled = await Promise.allSettled(jobs.map((j) => j.run()));
  const ok = settled.flatMap((s, i) => (s.status === "fulfilled" ? [{ source: jobs[i].source, notices: s.value }] : []));
  if (ok.length === 0) return { status: "unavailable", reason: "The official recall services did not respond. Try again later. This is not a safety result." };
  const notices = ok.flatMap((o) => o.notices);
  return {
    status: "ok", matches: rankMatches(item, notices),
    checked: [...new Set(ok.map((o) => o.source))], partial: ok.length < jobs.length,
  };
}
