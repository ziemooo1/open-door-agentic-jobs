// Checks the published agent files of both sites and how they fit together.
// Run with: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const json = async (path) => JSON.parse(await readFile(new URL(`../${path}`, import.meta.url), "utf8"));

const SITES = [
  { folder: "website-a", network: "muster_personal", agents: 1 },
  { folder: "website-b", network: "open_door", agents: 2 },
];

for (const site of SITES) {
  test(`${site.folder}: manifest, network and link map fit together`, async () => {
    const manifest = await json(`${site.folder}/agent-manifest.json`);
    const entry = manifest.networks[0];
    assert.equal(entry.name, site.network);
    assert.equal(entry.hocon, `./${site.network}.network.json`);
    assert.equal(manifest.deployment.mode, "static");
    assert.equal(manifest.peer_policy.mode, "closed");
    assert.equal(manifest.actions.bridge, "./bridge/action-bridge.html");

    const network = await json(`${site.folder}/${site.network}.network.json`);
    const names = network.tools.map((agent) => agent.name);
    assert.equal(names.length, site.agents);
    assert.ok(names.includes(entry.front_man), "front agent is in the network");

    const links = await json(`${site.folder}/links.json`);
    assert.ok(site.network in links.networks);
  });
}

test("website-b: two agents, the front agent delegates internally and calls website-a", async () => {
  const manifest = await json("website-b/agent-manifest.json");
  const network = await json("website-b/open_door.network.json");
  const front = network.tools.find((agent) => agent.name === "open_door_assistant");
  assert.ok(front.tools.includes("profile_builder"), "internal delegation");
  const partners = front.tools.filter((tool) => /^https?:/.test(tool));
  assert.equal(partners.length, 1);
  assert.ok(partners[0].endsWith("/muster_personal"));
  assert.deepEqual(manifest.allowed_peers, [new URL(partners[0]).origin]);
  assert.ok(partners[0] in network.link_labels, "the consent card has a label");
});

test("website-b: the profile builder is told to drop personal details", async () => {
  const network = await json("website-b/open_door.network.json");
  const builder = network.tools.find((agent) => agent.name === "profile_builder");
  for (const word of ["names", "contact details", "nationality", "residence status"]) {
    assert.ok(builder.instructions.includes(word), `mentions ${word}`);
  }
});

test("website-a's bridge lets exactly website-b call it", async () => {
  const bManifest = await json("website-b/agent-manifest.json");
  const bNetwork = await json("website-b/open_door.network.json");
  const partner = bNetwork.tools[0].tools.find((tool) => /^https?:/.test(tool));
  const { registerActions } = await import("../website-a/bridge/bridge-actions.js");
  const registered = [];
  registerActions({ register: (definition) => registered.push(definition) });
  assert.ok(bManifest.allowed_peers.includes(new URL(partner).origin));
  const bOrigin = new URL((await readFile(new URL("../tools/configure.mjs", import.meta.url), "utf8")).includes("localhost:8091")
    && partner.startsWith("http://127.0.0.1") ? "http://localhost:8091" : "https://opendoor.talara-studios.de").origin;
  for (const action of registered) assert.deepEqual(action.callerOrigins, [bOrigin]);
});
