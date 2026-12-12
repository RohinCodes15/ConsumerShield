import { randomUUID } from "node:crypto";
import { expect, test as base } from "@playwright/test";

/**
 * The app rate-limits uploads per client (10 a minute). The server for these tests trusts x-forwarded-for, so each
 * test presents as its own client, the way separate visitors would. The limit itself is covered by api.test.ts.
 */
export const test = base.extend({
  context: async ({ context }, provide) => {
    await context.setExtraHTTPHeaders({ "x-forwarded-for": randomUUID() });
    await provide(context);
  },
});

export { expect };
