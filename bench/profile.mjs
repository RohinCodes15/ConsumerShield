// Standalone handler profile: no HTTP server or Vitest overhead; never reads user receipts.
import { readdirSync, readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import ts from "typescript";
import assert from "node:assert/strict";

const temp = mkdtempSync(path.join(tmpdir(), "consumershield-profile-"));
try {
  // Compile the existing modules without bundling or downloading dependencies.
  for (const dir of ["src/lib", "src/lib/intel"]) {
    mkdirSync(path.join(temp, dir), { recursive: true });
    for (const file of readdirSync(dir).filter(f => f.endsWith(".ts") && !f.endsWith(".test.ts"))) {
      const output = ts.transpileModule(readFileSync(path.join(dir, file), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
      writeFileSync(path.join(temp, dir, file.replace(/\.ts$/, ".js")), output);
    }
  }
  const lines = ["APPLE STORE", "2026-12-01", "CASE 10.00", "TOTAL 10.00"];
  const content = "BT /F1 12 Tf 20 280 Td " + lines.map((line, i) => `${i ? "0 -20 Td " : ""}(${line}) Tj`).join(" ") + " ET";
  const objects = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>", "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 300] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>", `<< /Length ${content.length} >>\nstream\n${content}\nendstream`];
  let pdf = "%PDF-1.4\n"; const offsets = [0];
  objects.forEach((o, i) => { offsets.push(Buffer.byteLength(pdf)); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n` + offsets.slice(1).map(o => `${String(o).padStart(10, "0")} 00000 n \n`).join("") + `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  const childSource = `
const { readFileSync } = require("node:fs");
const { performance } = require("node:perf_hooks");
const started = performance.now();
const { extractReceipt } = require(${JSON.stringify(path.join(temp, "src/lib/intel/extract.js"))});
const loadedMs = performance.now() - started;
const sharp = require("sharp");
(async () => {
  const baselineRssBytes = process.memoryUsage().rss;
  const image = new Uint8Array(readFileSync("bench/receipts/r02-clean.png"));
  const measurements = [];
  async function measure(name, bytes) {
    const start = performance.now();
    const result = await extractReceipt(bytes, { today: "2026-12-11" });
    measurements.push({ name, ms: Math.round(performance.now() - start), ok: result.ok, code: result.ok ? null : result.code, rssBytes: process.memoryUsage().rss });
  }
  await measure("cold-first-extraction", image);
  for (let i = 0; i < 5; i++) await measure("warm-" + (i + 1), image);
  await measure("adaptive-heavy-blur", new Uint8Array(readFileSync("bench/receipts/r06-heavy-blur.png")));
  const large = new Uint8Array(await sharp(image).resize({ width: 3000, height: 4000, fit: "fill" }).png().toBuffer());
  await measure("12MP-input", large);
  await measure("text-pdf", new Uint8Array(Buffer.from(${JSON.stringify(Buffer.from(pdf).toString("base64"))}, "base64")));
  const concurrent = await Promise.all([extractReceipt(large, { today: "2026-12-11" }), extractReceipt(large, { today: "2026-12-11" })]);
  const peakRssBytes = process.resourceUsage().maxRSS * 1024;
  console.log(JSON.stringify({ coldHandlerReadyMs: Math.round(loadedMs + measurements[0].ms), mode: "standalone handlers; fresh process; no Next server, HTTP, browser or human review; native host CPU, not Render emulation", node: process.version, platform: process.platform, arch: process.arch, moduleLoadMs: Math.round(loadedMs), baselineRssBytes, peakRssBytes, concurrentResults: concurrent.map(r => r.ok ? "ok" : r.code), measurements }));
  process.exit(0);
})().catch(e => { console.error(e.message); process.exit(1); });
`;
  const env = { ...process.env, NODE_PATH: path.join(process.cwd(), "node_modules") };
  for (const key of Object.keys(env)) if (/API_KEY|ANTHROPIC|HOSTED_AI/.test(key)) delete env[key];
  const child = spawn(process.execPath, ["-e", childSource], { env, stdio: ["ignore", "pipe", "pipe"] });
  let output = "";
  child.stdout.on("data", chunk => { output += chunk; });
  child.stderr.on("data", chunk => process.stderr.write(chunk));
  const timer = setTimeout(() => child.kill("SIGKILL"), 180_000);
  const code = await new Promise(resolve => child.once("close", resolve));
  clearTimeout(timer);
  if (code !== 0) throw new Error(`Profile child exited ${code}`);
  const result = JSON.parse(output.trim());
  assert.equal(result.measurements.length, 9);
  assert.ok(result.peakRssBytes >= result.baselineRssBytes);
  assert.ok(result.measurements.every(m => Number.isFinite(m.ms) && m.ms >= 0 && typeof m.ok === "boolean"));
  writeFileSync("bench/results-resource-profile.json", JSON.stringify(result, null, 2) + "\n");
  console.log(JSON.stringify(result, null, 2));
} finally { rmSync(temp, { recursive: true, force: true }); }
