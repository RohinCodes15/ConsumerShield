export function GET(): Response {
  return Response.json({ ok: true, service: "consumershield", mode: "stateless", externalServices: "not-probed" }, { headers: { "cache-control": "no-store" } });
}
