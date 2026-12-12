/** Receipt abbreviations seen on POS printouts. A small static list: extend it as real receipts show gaps. */
const ABBREVIATIONS: Readonly<Record<string, string>> = {
  htr: "heater", spc: "space", ktl: "kettle", kttl: "kettle", ss: "stainless steel", blk: "black", wht: "white",
  vac: "vacuum", rbt: "robot", hdphn: "headphones", hdphns: "headphones", hphn: "headphones", wrls: "wireless", wl: "wireless",
  bt: "bluetooth", frz: "freezer", frzr: "freezer", fry: "fryer", fryr: "fryer", af: "air fryer", blndr: "blender",
  cffe: "coffee", cof: "coffee", mkr: "maker", brwr: "brewer", chrgr: "charger", chgr: "charger", cbl: "cable",
  pwr: "power", bk: "backpack", bkpk: "backpack", tv: "television", ctrl: "controller", spkr: "speaker", prtbl: "portable",
  elec: "electric", elctrc: "electric", slw: "slow", ckr: "cooker", prssr: "pressure", wtr: "water", btl: "bottle",
  lmp: "lamp", fan: "fan", crib: "crib", strlr: "stroller", mtrss: "mattress", ldr: "ladder", drll: "drill",
};

const GENERIC = new Set([
  "the", "and", "for", "with", "set", "pack", "pk", "ct", "new", "pro", "plus", "mini", "max", "ultra", "inch", "in", "of",
  "black", "white", "silver", "gray", "grey", "red", "blue", "green", "stainless", "steel", "small", "large", "medium",
  "xl", "xs", "sm", "lg", "md", "each", "ea", "qty", "item", "home", "kitchen", "electric", "portable",
]);

/** Sizes and units such as 1500W, 1.7L, 12OZ, 5QT are descriptive, not identity. */
const SIZE_TOKEN = /^\d+(\.\d+)?(w|l|oz|lb|lbs|in|gb|tb|mm|cm|v|mah|pk|ct|qt|gal|ft|hz|k)$/i;

export interface NormalizedName {
  /** Lowercase tokens with abbreviations expanded, sizes and filler removed. */
  readonly tokens: readonly string[];
  /** Tokens left after removing the leading brand guess. */
  readonly nouns: readonly string[];
  /** The leading token when it is a plausible brand (3+ letters, not a product word). */
  readonly brand: string | null;
}

const alnum = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** OCR confuses O/0, I/L/1, S/5 and Z/2 on thermal receipts, so both sides of a model comparison are folded the same way. */
export function normalizeModel(model: string): string {
  return alnum(model).replace(/o/g, "0").replace(/[il]/g, "1").replace(/s/g, "5").replace(/z/g, "2");
}

/** A model token needs 4+ characters mixing letters and digits, per matching rules. */
export function isStrongModel(model: string | undefined): model is string {
  if (!model || SIZE_TOKEN.test(model.trim()) || /^\d+x\d+$/i.test(model.trim())) return false;
  const m = alnum(model);
  return m.length >= 4 && /[a-z]/.test(m) && /\d/.test(m);
}

export function normalizeName(raw: string): NormalizedName {
  const words = raw.toLowerCase().replace(/[^a-z0-9.\- ]/g, " ").split(/\s+/).filter(Boolean);
  const expanded: string[] = [];
  for (const w of words) {
    const key = w.replace(/\./g, "");
    const rep = ABBREVIATIONS[key];
    if (rep) expanded.push(...rep.split(" "));
    else expanded.push(w);
  }
  const tokens = expanded
    .map((t) => t.replace(/^[-.]+|[-.]+$/g, ""))
    .filter((t) => t.length >= 2 && !SIZE_TOKEN.test(t) && !GENERIC.has(t) && !/^\d+$/.test(t));
  // A token that mixes letters and digits is a model number, not a word to match on.
  const words2 = tokens.filter((t) => !(/[a-z]/.test(t) && /\d/.test(t)));
  const first = words2[0];
  const abbreviated = first !== undefined && ABBREVIATIONS[first] !== undefined;
  const brand = first && first.length >= 3 && !abbreviated && !PRODUCT_WORDS.has(first) ? first : null;
  const nouns = brand ? words2.slice(1) : words2;
  return { tokens: words2, nouns, brand };
}

/** Words that name a product kind. A line that starts with one has no brand in front of it. */
export const PRODUCT_WORDS = new Set([
  "heater", "space", "kettle", "fryer", "air", "vacuum", "robot", "headphones", "blender", "coffee", "maker", "brewer", "charger",
  "cable", "power", "backpack", "television", "controller", "speaker", "cooker", "pressure", "water", "bottle", "lamp", "fan",
  "crib", "stroller", "mattress", "ladder", "drill", "tent", "blanket", "shoes", "toaster", "oven", "microwave", "mixer", "grill",
  "humidifier", "dehumidifier", "purifier", "freezer", "refrigerator", "dishwasher", "washer", "dryer", "monitor", "laptop",
  "phone", "tablet", "camera", "battery", "bike", "helmet", "scooter", "swing", "seat", "gate", "monitor", "candle", "milk",
  "bread", "cheese", "butter", "cereal", "juice", "snack", "chips", "peanut", "nuts", "salad", "chicken", "beef", "eggs",
]);

/** Brands and firms named by a notice title ("DREO Recalls ..." gives "dreo"). */
export function leadWords(title: string): string[] {
  const cut = title.split(/\b(recalls?|recalled|warns?|announces?)\b/i)[0] ?? title;
  return cut.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length >= 3);
}

const FOOD_WORDS = new Set([
  "milk", "bread", "cheese", "butter", "cereal", "juice", "snack", "chips", "peanut", "nuts", "salad", "chicken", "beef", "eggs",
  "yogurt", "cookie", "cookies", "candy", "chocolate", "sauce", "soup", "tuna", "salmon", "spinach", "lettuce", "flour", "rice",
  "pasta", "frozen", "organic", "grocery", "produce", "formula", "tofu", "hummus", "dip", "cream", "pizza", "sandwich",
]);

export function looksLikeFood(name: string): boolean {
  return normalizeName(name).tokens.some((t) => FOOD_WORDS.has(t));
}

export { alnum };

/** Letters OCR swaps for each other on thermal prints. */
const OCR_SWAPS: Readonly<Record<string, string>> = { I: "TL", T: "I", L: "I", O: "0", "0": "O", "5": "S", S: "5", "8": "B", B: "8" };

const isKnownWord = (w: string) => ABBREVIATIONS[w.toLowerCase()] !== undefined || PRODUCT_WORDS.has(w.toLowerCase());

/**
 * Conservative repair of OCR slips in an item name: a unit glued to digits ("320Z" is "32OZ"), and a word that is
 * not a known word but becomes exactly one known word after a single common letter swap ("BIL" is "BTL").
 * Anything ambiguous or unknown is left alone.
 */
export function repairItemName(name: string): string {
  return name
    .replace(/(\d)0Z\b/gi, "$1OZ")
    .split(" ")
    .map((token) => {
      if (token.length < 3 || !/^[A-Za-z]+$/.test(token) || isKnownWord(token)) return token;
      const fixes = new Set<string>();
      for (let i = 0; i < token.length; i++) {
        for (const sub of OCR_SWAPS[token[i].toUpperCase()] ?? "") {
          const candidate = token.slice(0, i) + (token[i] === token[i].toLowerCase() ? sub.toLowerCase() : sub) + token.slice(i + 1);
          if (isKnownWord(candidate)) fixes.add(candidate);
        }
      }
      return fixes.size === 1 ? [...fixes][0] : token;
    })
    .join(" ");
}
