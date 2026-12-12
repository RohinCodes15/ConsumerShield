/**
 * Source-backed policy rules. Every rule names the page it came from, a quote, and the day it was read.
 * `verified`: the rule text was read on the official page by me, in a browser, on `retrievedOn`.
 * `reported`: a research agent read the page once; I could not re-read it. Treated as an estimate.
 * Retailers whose pages block automated access (Target, Walmart, Best Buy, Costco, Amazon, Home Depot, Lowe's)
 * have no rule here on purpose: the engine answers "unknown" for them instead of guessing.
 */
export type Verification = "verified" | "reported";

export interface PolicySource {
  readonly url: string;
  readonly quote: string | null;
  readonly retrievedOn: string;
  /** Effective date printed on the page, or null when the page prints none. */
  readonly effectiveOn: string | null;
  readonly verification: Verification;
}

export interface HolidayExtension {
  /** Items received from this date through `receivedThrough` may be returned until `returnThrough`. */
  readonly receivedFrom: string;
  readonly receivedThrough: string;
  readonly returnThrough: string;
}

export interface ReturnRule {
  readonly id: string;
  readonly retailer: string;
  /** Lowercase names that identify the retailer on a receipt. */
  readonly aliases: readonly string[];
  readonly windowDays: number;
  readonly countsFrom: string;
  readonly holiday: readonly HolidayExtension[];
  /** Item words the policy lists as ineligible or special. */
  readonly exclusions: readonly { readonly words: readonly string[]; readonly note: string }[];
  readonly caveats: readonly string[];
  readonly source: PolicySource;
}

export interface WarrantyRule {
  readonly id: string;
  readonly maker: string;
  /** Lowercase words in an item name that identify this maker's products. */
  readonly aliases: readonly string[];
  readonly categories: readonly string[];
  readonly excludedWords: readonly string[];
  readonly months: number;
  readonly scope: string;
  readonly countsFrom: string;
  readonly caveats: readonly string[];
  readonly source: PolicySource;
}

export const RETURN_RULES: readonly ReturnRule[] = [
  {
    id: "apple-us-returns", retailer: "Apple", aliases: ["apple", "apple store"],
    windowDays: 14, countsFrom: "the day you received the item (your purchase date for in-store purchases)",
    holiday: [{ receivedFrom: "2026-11-06", receivedThrough: "2026-12-25", returnThrough: "2027-01-08" }],
    exclusions: [
      { words: ["software"], note: "Opened software is not returnable under this policy." },
      { words: ["gift", "card"], note: "Gift cards are not returnable under this policy." },
    ],
    caveats: ["Carrier-financed iPhone and iPad purchases are not eligible for the holiday extension.", "Only items bought directly from Apple can be returned to Apple."],
    source: {
      url: "https://www.apple.com/shop/help/returns_refund",
      quote: "You have 14 calendar days to return an item from the date you received it.",
      retrievedOn: "2026-12-11", effectiveOn: null, verification: "verified",
    },
  },
];

export const WARRANTY_RULES: readonly WarrantyRule[] = [
  {
    id: "irobot-standard", maker: "iRobot", aliases: ["irobot", "roomba", "braava"],
    categories: ["robot", "vacuum", "mop"], excludedWords: ["filter", "filters", "brush", "brushes", "bag", "bags", "accessory", "replacement"],
    months: 12, scope: "iRobot robots, including the battery", countsFrom: "the purchase date, or the delivery date if it differs",
    caveats: ["Consumables such as filters, brushes and bags are not covered.", "Proof of purchase and the serial number are required.", "Purchases from unauthorized sellers may not be covered."],
    source: {
      url: "https://homesupport.irobot.com/articles/en_US/Knowledge/3096",
      quote: "for the period of one (1) year from the date of purchase, or the date of delivery if that is not the same as the date of purchase",
      retrievedOn: "2026-12-11", effectiveOn: null, verification: "verified",
    },
  },
  {
    id: "keurig-brewer", maker: "Keurig", aliases: ["keurig"],
    categories: ["brewer", "maker"], excludedWords: ["pod", "pods", "cup", "cups", "filter", "filters", "descaler", "cleaner", "cleaning", "accessory", "replacement"],
    months: 12, scope: "Keurig brewers", countsFrom: "the purchase date",
    caveats: ["Keurig describes an extra 12 months only when the brewer is connected through its app; that is not counted here.", "Proof of purchase is required."],
    source: {
      url: "https://www.keurig.com/connectedwarranty",
      quote: "warrants that your brewer will be free of defects in materials or workmanship under normal home use for one year from the date of purchase",
      retrievedOn: "2026-12-11", effectiveOn: null, verification: "verified",
    },
  },
  {
    id: "instant-pot", maker: "Instant Pot", aliases: ["instant pot", "instantpot"],
    categories: ["cooker", "fryer", "oven", "blender"], excludedWords: ["lid", "seal", "ring", "cookbook", "accessory", "replacement"],
    months: 12, scope: "Instant Pot appliances bought from authorized retailers", countsFrom: "the later of the purchase or delivery date",
    caveats: ["Only authorized retailers qualify.", "The page shows two different effective dates."],
    source: {
      url: "https://instantpot.com/pages/product-warranties",
      quote: null, retrievedOn: "2026-12-11", effectiveOn: null, verification: "reported",
    },
  },
  {
    id: "nintendo-hardware", maker: "Nintendo", aliases: ["nintendo"],
    categories: ["console", "switch"], excludedWords: ["game", "software", "case", "cover", "protector", "charger", "cable", "adapter", "dock", "controller", "joy", "skin", "stand", "grip", "accessory", "replacement"],
    months: 12, scope: "Nintendo hardware in the Americas", countsFrom: "the purchase date",
    caveats: ["The purchase date must be registered at the point of sale or shown to Nintendo."],
    source: {
      url: "https://en-americas-support.nintendo.com/app/answers/detail/a_id/50404/~/warranty-and-service-information",
      quote: null, retrievedOn: "2026-12-11", effectiveOn: null, verification: "reported",
    },
  },
];
