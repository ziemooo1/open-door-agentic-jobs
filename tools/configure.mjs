#!/usr/bin/env node
// Points both websites at each other, for local checks or for the hosted subdomains,
// then rebuilds the pages and the agent files.
//
//   node tools/configure.mjs local        # A on http://127.0.0.1:8090, B on http://localhost:8091
//   node tools/configure.mjs production   # the talara-studios.de subdomains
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

await edit("website-b/agent-manifest.json", (text) => {
  const manifest = JSON.parse(text);
  manifest.allowed_peers = [target.a];
  return `${JSON.stringify(manifest, null, 2)}\n`;
});

await edit("website-b/index.html", (text) => text
  .replace(new RegExp(`(data-partner="muster_personal" href=")${anyOrigin}/`), `$1${target.a}/`));

await edit("website-a/bridge/bridge-actions.js", (text) => text
  .replace(/static CALLERS = \[[^\]]*\];/, `static CALLERS = [\n    "${target.b}",\n  ];`));

const run = (args) => execFileSync(process.execPath, args, { cwd: ROOT, stdio: "inherit" });
run(["tools/build-site.mjs", "--base-url", target.a]);
const SKILL = "vendor-agentic-web/skills/agentify-website/scripts/build_network.mjs";
run([SKILL, "website-a/muster_personal.hocon", "--manifest", "website-a/agent-manifest.json"]);
run([SKILL, "website-b/open_door.hocon", "--manifest", "website-b/agent-manifest.json"]);
console.log(`OK: configured for ${name}. Website A: ${target.a}/  Website B: ${target.b}/`);
