// Every receipt gets one category. It decides which features apply to it.

export type Category =
  | "groceries" | "shopping" | "dining" | "fuel" | "medical" | "insurance" | "travel" | "utilities" | "other";

export interface CategoryInfo {
  label: string;
  /** Check its items against product and food recalls. */
  recalls: boolean;
  /** Offer to track an insurance or HSA/FSA reimbursement. */
  claimable: boolean;
  /** Plan the next trip from how often items are bought here. */
  restock: boolean;
}

export const CATEGORIES: Record<Category, CategoryInfo> = {
  groceries: { label: "Groceries", recalls: true, claimable: false, restock: true },
  shopping: { label: "Shopping", recalls: true, claimable: false, restock: true },
  dining: { label: "Dining", recalls: false, claimable: false, restock: true },
  fuel: { label: "Gas & fuel", recalls: false, claimable: false, restock: false },
  medical: { label: "Medical & dental", recalls: false, claimable: true, restock: false },
  insurance: { label: "Insurance", recalls: false, claimable: false, restock: false },
  travel: { label: "Travel, tolls & parking", recalls: false, claimable: false, restock: false },
  utilities: { label: "Bills & utilities", recalls: false, claimable: false, restock: false },
  other: { label: "Other", recalls: true, claimable: false, restock: false },
};

export const CATEGORY_ORDER = Object.keys(CATEGORIES) as Category[];

// Checked in order: the first group with a hit wins. Words are matched at word starts.
const RULES: [Category, RegExp][] = [
  ["medical", /\b(dental|dentist|dds|dmd|orthodont|clinic|medical|patient|copay|co-pay|pharmacy|rx|prescription|optometr|vision center|hospital|urgent care|physician|pediatric|prophylaxis|x-?rays?|exam\b|chiropract|therapy|lab corp|labcorp|quest diagnostics)/i],
  ["insurance", /\b(insurance|premium\s+(due|amount|paid|payment)|policy\s*(no|number|#)|coverage period|underwrit|deductible|geico|allstate|progressive|state farm)/i],
  ["fuel", /\b(fuel|unleaded|diesel|\d+\.\d{2,3}\s*gal|price\s*\/\s*gal|pump\s*#?\s*\d|regular\s+\d|premium\s+\d|shell|chevron|exxon|mobil|texaco|arco|valero|sunoco|marathon|bp\b|ev charg)/i],
  ["travel", /\b(toll|parking|park\s*&|garage|transit|metro|airline|airport|boarding|hotel|motel|inn\b|lodging|uber|lyft|taxi|rental car|car rental|amtrak|fare)/i],
  ["utilities", /\b(electric|utility|utilities|water\s+(bill|service)|kwh|internet|broadband|wireless bill|phone bill|statement date|account number|gas\s+service|sewer|trash)/i],
  ["dining", /\b(restaurant|cafe|café|coffee|grill|pizza|pizzeria|bistro|diner|kitchen|bar\b|pub\b|taqueria|sushi|burger|bakery|server:|table\s*#?\s*\d|guests?:|gratuity|tip\b|dine in|take ?out|to go)/i],
  ["groceries", /\b(market|grocery|grocer|supermarket|foods\b|produce|deli|bananas?|milk|eggs|bread|organic|lb\s*@|\/lb)/i],
];

/** Best guess from the store name and the receipt text. People can change it on the review screen. */
export function guessCategory(merchant: string, text: string): Category {
  const haystack = `${merchant}\n${text}`;
  for (const [category, pattern] of RULES) if (pattern.test(haystack)) return category;
  return "shopping";
}
