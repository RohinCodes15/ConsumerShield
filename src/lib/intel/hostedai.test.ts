import { beforeEach, expect, it } from "vitest";
import { hostedAiConfigured, resetHostedAiUsage, takeHostedAiKey } from "./hostedai";

const on = { HOSTED_AI_ENABLED: "1", ANTHROPIC_API_KEY: "test-only", ANTHROPIC_RECEIPT_MODEL: "m", HOSTED_AI_DAILY_LIMIT: "2" };
const day1 = new Date("2026-12-11T10:00:00Z");
const day2 = new Date("2026-12-12T10:00:00Z");

beforeEach(resetHostedAiUsage);

it("stays off when the operator switch is missing even with key and model", () => {
  const env = { ...on, HOSTED_AI_ENABLED: undefined };
  expect(hostedAiConfigured(env)).toBe(false);
  expect(takeHostedAiKey(env, day1)).toBeUndefined();
});

it("stays off when the model is missing", () => {
  expect(takeHostedAiKey({ ...on, ANTHROPIC_RECEIPT_MODEL: "" }, day1)).toBeUndefined();
});

it("stops after the daily limit and resets the next UTC day", () => {
  expect(takeHostedAiKey(on, day1)).toBe("test-only");
  expect(takeHostedAiKey(on, day1)).toBe("test-only");
  expect(takeHostedAiKey(on, day1)).toBeUndefined();
  expect(takeHostedAiKey(on, day2)).toBe("test-only");
});

it("a limit of 0 blocks all hosted calls", () => {
  expect(takeHostedAiKey({ ...on, HOSTED_AI_DAILY_LIMIT: "0" }, day1)).toBeUndefined();
});
