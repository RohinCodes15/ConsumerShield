/** One official recall notice, normalised from CPSC or openFDA. */
export interface RecallNotice {
  readonly source: "cpsc" | "fda";
  readonly id: string;
  readonly title: string;
  readonly url: string;
  /** ISO date the notice was published or classified. */
  readonly publishedOn: string;
  readonly hazard: string | null;
  readonly remedy: string | null;
  /** Product names as the notice states them. */
  readonly productNames: readonly string[];
  /** Brands and firms named by the notice (manufacturer fields plus the title's lead words). */
  readonly firms: readonly string[];
  /** Free text searched for model numbers: titles, product names and descriptions. */
  readonly text: string;
  readonly upcs: readonly string[];
  /** openFDA code_info (lots, UPCs) when present. */
  readonly codeInfo: string | null;
}
