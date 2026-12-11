import { connection } from "next/server";
import { hostedAiConfigured } from "@/lib/intel/hostedai";


/** Tells the page whether hosted AI extraction is configured, so consent is only asked for when it applies. */
export async function GET(): Promise<Response> {
  await connection();
  return Response.json({ vision: hostedAiConfigured() }, { headers: { "cache-control": "no-store" } });
}
