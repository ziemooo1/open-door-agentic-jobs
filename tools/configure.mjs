#!/usr/bin/env node
// Points both websites at each other, for local checks or for the hosted subdomains,
// then rebuilds the pages and the agent files.
//
//   node tools/configure.mjs local        # A on http://127.0.0.1:8090, B on http://localhost:8091
//   node tools/configure.mjs production   # the talara-studios.de subdomains
//   node tools/configure.mjs production --funded
//                                         # ... and visitors chat without a key, through the
//                                         # site's proxy at /llm/v1 (deploy/proxy), on Claude
//
// It changes: Website B's partner URL (open_door.hocon) and allowed peer
// (agent-manifest.json), the employer link on B's page, the caller Website A's bridge
// allows, and A's base URL for canonical links, sitemap and jobs.json.

import { readFile, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

const TARGETS = {
  local: {
    a: "http://127.0.0.1:8090",
    b: "http://localhost:8091",
  },
  production: {
    a: "https://muster-personal.talara-studios.de",
    b: "https://opendoor.talara-studios.de",
  },
};

const name = process.argv[2];
const funded = process.argv.includes("--funded");
const OTARI = "https://api.otari.ai/api/v1";
// The model the networks name. The site-funded proxy serves Claude Haiku 5.5; visitors who
// add their own Otari key get the Otari model, which the runtime fills in for that key.
const MODEL = funded ? "claude-haiku-5-5" : "alibaba/qwen3.8-flash";
const target = TARGETS[name];
if (!target) {
  console.error(`Usage: node tools/configure.mjs ${Object.keys(TARGETS).join("|")}`);
  process.exit(1);
}

async function edit(path, change) {
  const file = join(ROOT, path);
  const before = await readFile(file, "utf8");
  const after = change(before);
  if (after === before) {
    console.log(`unchanged: ${path}`);
  } else {
    await writeFile(file, after);
    console.log(`updated:   ${path}`);
  }
}

const anyOrigin = "https?://[^\"/\\s]+";

await edit("website-b/open_door.hocon", (text) => text
  .replace(new RegExp(`${anyOrigin}/muster_personal`, "g"), `${target.a}/muster_personal`));

if (funded && name !== "production") {
  console.error("--funded only works with production: the proxy runs on the subdomains.");
  process.exit(1);
}

const router = (site) => funded
  ? { base_url: `${site}/llm/v1`, publisher_funded: true, mock: false, byok_router: OTARI }
  : { base_url: OTARI, mock: false, byok_router: OTARI };

await edit("website-b/agent-manifest.json", (text) => {
  const manifest = JSON.parse(text);
  manifest.allowed_peers = [target.a];
  manifest.llm_router = router(target.b);
  return `${JSON.stringify(manifest, null, 2)}\n`;
});

await edit("website-a/agent-manifest.json", (text) => {
  const manifest = JSON.parse(text);
  manifest.llm_router = router(target.a);
  return `${JSON.stringify(manifest, null, 2)}\n`;
});

for (const hocon of ["website-a/muster_personal.hocon", "website-b/open_door.hocon"]) {
  await edit(hocon, (text) => text.replace(/("model_name":\s*")[^"]*(")/g, `$1${MODEL}$2`));
}

await edit("website-b/index.html", (text) => text
  .replace(new RegExp(`(data-partner="muster_personal" href=")${anyOrigin}/`), `$1${target.a}/`));

await edit("website-a/bridge/bridge-actions.js", (text) => text
  .replace(/static CALLERS = \[[^\]]*\];/, `static CALLERS = [\n    "${target.b}",\n  ];`));

const run = (args) => execFileSync(process.execPath, args, { cwd: ROOT, stdio: "inherit" });
run(["tools/build-site.mjs", "--base-url", target.a]);
const SKILL = "vendor-agentic-web/skills/agentify-website/scripts/build_network.mjs";
run([SKILL, "website-a/muster_personal.hocon", "--manifest", "website-a/agent-manifest.json"]);
run([SKILL, "website-b/open_door.hocon", "--manifest", "website-b/agent-manifest.json"]);
console.log(`OK: configured for ${name}${funded ? " (site-funded chat on Claude)" : ""}. Website A: ${target.a}/  Website B: ${target.b}/`);
