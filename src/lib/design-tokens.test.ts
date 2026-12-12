import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DURATION_MS, SPRING } from "./motion";

const css = readFileSync("src/app/globals.css", "utf8");
const color = (name: string): string => {
  const m = css.match(new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!m) throw new Error(`missing --color-${name}`);
  return m[1];
};
const channel = (v: number) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const luminance = (hex: string) => { const n = parseInt(hex.slice(1), 16); return 0.2126 * channel(n >> 16) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255); };
const contrast = (a: string, b: string) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };

describe("lime accent", () => {
  it("carries dark ink at AAA contrast on both resting and hover fills", () => {
    expect(contrast(color("ink"), color("lime"))).toBeGreaterThanOrEqual(7);
    expect(contrast(color("ink"), color("lime-hover"))).toBeGreaterThanOrEqual(7);
  });
  it("has a darker text shade that reads on white and on the canvas surface", () => {
    expect(contrast(color("lime-deep"), color("paper"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(color("lime-deep"), color("canvas"))).toBeGreaterThanOrEqual(4.5);
  });
  it("stays distinct from the verified green so an accent is never read as a status", () => {
    expect(contrast(color("lime"), color("ok"))).toBeGreaterThan(3);
  });
});

describe("motion tokens", () => {
  it("keep microinteractions, components and shared layout inside their bands", () => {
    expect(DURATION_MS.micro).toBeGreaterThanOrEqual(120);
    expect(DURATION_MS.micro).toBeLessThanOrEqual(180);
    expect(DURATION_MS.component).toBeGreaterThanOrEqual(220);
    expect(DURATION_MS.component).toBeLessThanOrEqual(350);
    expect(DURATION_MS.layout).toBeGreaterThanOrEqual(350);
    expect(DURATION_MS.layout).toBeLessThanOrEqual(500);
  });
  it("shared layout moves settle without bounce", () => {
    expect(SPRING.layout.bounce ?? 0).toBe(0);
  });
  it("css and ts durations agree", () => {
    expect(css).toMatch(new RegExp(`--dur-micro:\\s*${DURATION_MS.micro}ms`));
    expect(css).toMatch(new RegExp(`--dur-component:\\s*${DURATION_MS.component}ms`));
    expect(css).toMatch(new RegExp(`--dur-layout:\\s*${DURATION_MS.layout}ms`));
  });
});
