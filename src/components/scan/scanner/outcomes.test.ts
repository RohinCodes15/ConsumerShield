import { describe, expect, it } from "vitest";
import { completion, type Outcome } from "./outcomes";

const o = (kind: Outcome["kind"], headline: string, detail = "", incomplete = false): Outcome => ({ kind, title: kind, headline, detail, tone: "quiet", incomplete });

describe("completion", () => {
  it("says the analysis is complete only when every check finished", () => {
    const c = completion([o("return", "Until Dec 20, 2026"), o("warranty", "None verified"), o("recall", "No notice found")]);
    expect(c.title).toBe("Analysis complete");
    expect(c.gaps).toBe(false);
  });
  it("names the gap instead of claiming completion when the recall check was incomplete", () => {
    const c = completion([o("return", "Until Dec 20, 2026"), o("warranty", "None verified"), o("recall", "Check incomplete", "2 items not fully checked", true)]);
    expect(c.title).toBe("Analysis finished with gaps");
    expect(c.gaps).toBe(true);
    expect(c.note).toMatch(/recall check did not finish/i);
  });
  it("always keeps the no-guarantee line", () => {
    for (const incomplete of [false, true]) expect(completion([o("recall", "x", "", incomplete)]).note).toMatch(/does not guarantee/i);
  });
});
