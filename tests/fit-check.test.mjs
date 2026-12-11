// Checks the fit check and the reads Website A shares with other agent sites.
// Run with: npm test
import test from "node:test";
import assert from "node:assert/strict";
import {
  checkFit, normalizeProfile, JOBS, JOB_FIT, GERMAN_LEVELS, LICENCES, TRAININGS, EXPERIENCE,
} from "../website-a/js/jobs.js";
import { FIT_SCHEMA } from "../website-a/js/fit-schema.js";

const TODAY = "2026-12-11";
const byId = (answer, id) => answer.results.find((job) => job.id === id);

test("every job has fit data that uses only known values", () => {
  for (const job of JOBS) {
    const fit = JOB_FIT[job.id];
    assert.ok(fit, `job ${job.id} has fit data`);
    assert.ok(fit.german in GERMAN_LEVELS);
    for (const need of fit.needs) {
      for (const option of need.any) {
        const [kind, id] = option.split(":");
        const list = { licence: LICENCES, training: TRAININGS, experience: EXPERIENCE }[kind];
        assert.ok(list && id in list, `${job.id}: ${option}`);
      }
    }
  }
});

test("a forklift driver with A2 German and day work gets the forklift job in Fürth", () => {
  const answer = checkFit({ german: "A2", licences: ["forklift"], experience: ["warehouse"], shifts: ["day"] }, TODAY);
  assert.equal(answer.ok, true);
  const job = byId(answer, "10001");
  assert.equal(job.verdict, "fits");
  assert.equal(answer.results[0].verdict, "fits", "best matches come first");
  // Two shifts are not what this person can work.
  assert.equal(byId(answer, "10002").verdict, "not-yet");
  assert.match(byId(answer, "10002").blockers.join(" "), /shift/);
});

test("a missing licence blocks, a missing soft need is only a gap", () => {
  const noLicence = checkFit({ german: "B1", shifts: ["day"] }, TODAY);
  assert.equal(byId(noLicence, "10001").verdict, "not-yet");
  assert.match(byId(noLicence, "10001").blockers.join(" "), /Forklift licence/);
  const noExperience = checkFit({ german: "B1", licences: ["forklift"] }, TODAY);
  assert.equal(byId(noExperience, "10001").verdict, "fits-with-gaps");
  const food = checkFit({ german: "A1" }, TODAY);
  assert.equal(byId(food, "10009").verdict, "fits-with-gaps");
});

test("German one level below is a gap, two levels below blocks", () => {
  const oneBelow = checkFit({ german: "A1", licences: ["forklift"], experience: ["warehouse"] }, TODAY);
  assert.equal(byId(oneBelow, "10001").verdict, "fits-with-gaps");
  const twoBelow = checkFit({ german: "none", licences: ["forklift"], experience: ["warehouse"] }, TODAY);
  assert.equal(byId(twoBelow, "10001").verdict, "not-yet");
  assert.match(byId(twoBelow, "10001").blockers.join(" "), /German/);
});

test("either option of a need is enough", () => {
  const training = checkFit({ german: "B1", training: "metal" }, TODAY);
  const experience = checkFit({ german: "B1", experience: ["quality"] }, TODAY);
  assert.equal(byId(training, "10008").verdict, "fits");
  assert.equal(byId(experience, "10008").verdict, "fits");
  assert.equal(byId(checkFit({ german: "B1" }, TODAY), "10008").verdict, "not-yet");
});

test("places and hours filter as stated", () => {
  const answer = checkFit({ german: "C1", locations: ["bamberg"], hours: "part-time" }, TODAY);
  for (const job of answer.results) {
    if (job.verdict !== "not-yet") {
      assert.equal(job.location, "Bamberg");
      assert.ok(job.hours !== "Full-time");
    }
  }
  assert.equal(byId(answer, "10009").verdict, "fits-with-gaps", "full-or-part-time counts as part-time");
});

test("the check refuses names and unknown values, and changes nothing", () => {
  assert.equal(normalizeProfile({ name: "Olena" }).ok, false);
  assert.equal(normalizeProfile({ phone: "0911" }).field, "phone");
  assert.equal(normalizeProfile({ german: "fluent" }).field, "german");
  assert.equal(normalizeProfile({ licences: ["pilot"] }).field, "licences");
  const before = JSON.stringify(JOB_FIT);
  checkFit({ german: "B2", licences: ["forklift", "forklift"] }, TODAY);
  assert.equal(JSON.stringify(JOB_FIT), before);
});

test("no verdict ever says rejected, and each has a next step with a phone number", () => {
  const answer = checkFit({}, TODAY);
  assert.equal(answer.results.length, JOBS.filter((job) => job.validThrough >= TODAY).length);
  for (const job of answer.results) {
    assert.doesNotMatch(JSON.stringify(job), /reject/i);
    assert.match(job.nextStep, /\+49/);
  }
});

test("the schema the agents see matches what the check accepts", () => {
  assert.deepEqual(FIT_SCHEMA.properties.german.enum, Object.keys(GERMAN_LEVELS));
  assert.deepEqual(FIT_SCHEMA.properties.licences.items.enum, Object.keys(LICENCES));
  assert.equal(FIT_SCHEMA.additionalProperties, false);
  for (const key of Object.keys(FIT_SCHEMA.properties)) {
    assert.ok(normalizeProfile({ [key]: undefined }).ok, key);
  }
});

test("website-a's bridge shares exactly three reads, with full job links", async () => {
  const { registerActions } = await import("../website-a/bridge/bridge-actions.js");
  const registered = [];
  registerActions({ register: (definition) => registered.push(definition) });
  assert.deepEqual(registered.map((a) => a.name).sort(), ["check_fit", "get_job_board", "search_jobs"]);
  for (const action of registered) {
    assert.equal(action.effect, "read");
    assert.equal(action.availability, "bridge");
    assert.ok(!action.callerOrigins.includes("*"));
  }
  const fit = registered.find((a) => a.name === "check_fit")
    .execute({ german: "A2", licences: ["forklift"], shifts: ["day"] });
  assert.equal(fit.ok, true);
  assert.match(fit.results[0].url, /^(https?|file):\/\/.+\/jobs\/[a-z0-9-]+\/$/, "absolute link to the job page");
  const refused = registered.find((a) => a.name === "search_jobs").execute({ location: "atlantis" });
  assert.equal(refused.ok, false);
});
