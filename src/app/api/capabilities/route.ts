import { connection } from "next/server";


/** Tells the page whether hosted AI extraction is configured, so consent is only asked for when it applies. */
export async function GET(): Promise<Response> {
  await connection();
  return Response.json({ vision: Boolean(process.env.ANTHROPIC_API_KEY && process.env.ANTHROPIC_RECEIPT_MODEL) }, { headers: { "cache-control": "no-store" } });
}
