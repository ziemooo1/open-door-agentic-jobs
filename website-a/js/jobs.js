// Pure logic without the DOM: formatting, filtering, checking.
// Runs in the browser and in the generator (Node), so both use the same rules.

import {
  COMPANY, JOBS, CATEGORIES, SHIFTS, HOURS, CONVERSION, LOCATIONS,
  GERMAN_LEVELS, LICENCES, TRAININGS, EXPERIENCE, JOB_FIT,
} from "../data/jobs.js";

export {
  COMPANY, JOBS, CATEGORIES, SHIFTS, HOURS, CONVERSION, LOCATIONS,
  GERMAN_LEVELS, LICENCES, TRAININGS, EXPERIENCE, JOB_FIT,
};

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

// German names visitors may type, so "Nürnberg" finds Nuremberg.
const LOCATION_ALIASES = { nuremberg: "Nürnberg Nuernberg" };

export function formatEuro(cents) {
  return `€${(cents / 100).toFixed(2)}`;
}

export function formatDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}

export function startText(job) {
  return job.start === "immediately" ? "Immediately" : `From ${formatDate(job.start)}`;
}

export function jobPath(job) {
  return `jobs/${job.slug}/`;
}

export function branchFor(job) {
  return COMPANY.branches[LOCATIONS[job.location].branch];
}

// Lower case, umlauts spelled out, so "fuerth" and "Fürth" match.
export function fold(text) {
  return String(text).toLowerCase()
    .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
    .replace(/ı/g, "i");
}

function searchText(job) {
  return fold([
    job.title, CATEGORIES[job.category], LOCATIONS[job.location].name,
    LOCATION_ALIASES[job.location] ?? "", job.assignment, job.summary,
    SHIFTS[job.shift], HOURS[job.hours],
    ...job.tasks, ...job.requirements, ...job.allowances, ...job.perks,
  ].join(" "));
}

export const FILTER_KEYS = ["q", "location", "category", "shift", "hours"];

const FILTER_LISTS = {
  location: LOCATIONS,
  category: CATEGORIES,
  shift: SHIFTS,
  hours: HOURS,
};

// Checks filters without changing anything. An empty value means "all".
export function normalizeFilters(raw = {}) {
  const filters = { q: "", location: "", category: "", shift: "", hours: "" };
  for (const key of Object.keys(raw)) {
    if (!FILTER_KEYS.includes(key)) {
      return { ok: false, field: key, reason: `Unknown filter "${key}".` };
    }
  }
  const q = String(raw.q ?? "").trim().replace(/\s+/g, " ");
  if (q.length > 80) {
    return { ok: false, field: "q", reason: "The search text can be at most 80 characters long." };
  }
  filters.q = q;
  for (const [key, list] of Object.entries(FILTER_LISTS)) {
    const value = String(raw[key] ?? "").trim();
    if (value && !(value in list)) {
      return {
        ok: false, field: key,
        reason: `"${value}" is not a valid ${key}. Allowed: ${Object.keys(list).join(", ")}.`,
      };
    }
    filters[key] = value;
  }
  return { ok: true, filters };
}

export function isOpen(job, today) {
  return job.validThrough >= today;
}

export function todayIso(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// Returns the matching open jobs, newest first.
export function searchJobs(filters, today = todayIso()) {
  const words = fold(filters.q || "").split(" ").filter(Boolean);
  return JOBS
    .filter((job) => isOpen(job, today))
    .filter((job) => !filters.location || job.location === filters.location)
    .filter((job) => !filters.category || job.category === filters.category)
    .filter((job) => !filters.shift || job.shift === filters.shift)
    .filter((job) => !filters.hours
      || job.hours === filters.hours
      || job.hours === "full-or-part-time")
    .filter((job) => {
      const text = searchText(job);
      return words.every((word) => text.includes(word));
    })
    .sort((a, b) => b.datePosted.localeCompare(a.datePosted) || a.id.localeCompare(b.id));
}

// Readable summary of a job, for cards, jobs.json and the agents.
export function jobSummary(job) {
  const branch = branchFor(job);
  return {
    id: job.id,
    title: job.title,
    category: CATEGORIES[job.category],
    location: LOCATIONS[job.location].name,
    shift: SHIFTS[job.shift],
    hours: HOURS[job.hours],
    weeklyHours: job.weeklyHours,
    pay: `from ${formatEuro(job.payFrom)} per hour`,
    payBasis: `${COMPANY.collectiveAgreement}, pay grade ${job.payGrade}`,
    allowances: job.allowances,
    directHire: CONVERSION[job.conversion],
    assignment: job.assignment,
    start: startText(job),
    summary: job.summary,
    path: jobPath(job),
    contact: `${branch.contact}, ${branch.name}`,
    germanNeeded: GERMAN_LEVELS[JOB_FIT[job.id].german],
    mustHave: fitNeedsText(job),
  };
}

// Searches jobs from raw filters without touching any page. Used by the home page,
// the page's site actions and the bridge that other agent sites call.
export function findJobs(raw, today = todayIso()) {
  const checked = normalizeFilters(raw);
  if (!checked.ok) return checked;
  const results = searchJobs(checked.filters, today);
  return { ok: true, today, filters: checked.filters, total: results.length, results: results.map(jobSummary) };
}

// Public company facts, as the home page shows them.
export function companyFacts() {
  return {
    name: COMPANY.name,
    region: COMPANY.region,
    collectiveAgreement: COMPANY.collectiveAgreement,
    email: COMPANY.email,
    branches: Object.values(COMPANY.branches).map((b) => ({
      name: b.name,
      address: `${b.street}, ${b.postalCode} ${b.city}`,
      phone: b.phone,
      contact: `${b.contact}, ${b.contactRole}`,
      hours: b.hours,
    })),
    benefits: COMPANY.benefits.map((b) => `${b.title}: ${b.text}`),
    howToApply: COMPANY.steps.map((step) => `${step.title}: ${step.text}`),
    filterValues: {
      location: Object.keys(LOCATIONS),
      category: Object.keys(CATEGORIES),
      shift: Object.keys(SHIFTS),
      hours: Object.keys(HOURS),
    },
    fitCheckValues: {
      german: GERMAN_LEVELS,
      licences: LICENCES,
      training: TRAININGS,
      experience: EXPERIENCE,
    },
  };
}

// ---------- fit check ----------
// Compares what a job seeker brings with what each open job needs. It never sees a name
// or contact details, and it never rejects anyone: "does not fit yet" always comes with
// the reason and the branch to ask. Same rules for the page's form, its assistant and
// other agent sites.

const GERMAN_ORDER = Object.keys(GERMAN_LEVELS);

export const FIT_PROFILE_KEYS = [
  "german", "licences", "training", "experience", "shifts", "hours", "locations",
];

const OPTION_LABELS = {
  licence: LICENCES,
  training: TRAININGS,
  experience: EXPERIENCE,
};

function optionLabel(option) {
  const [kind, id] = option.split(":");
  return OPTION_LABELS[kind][id];
}

// The job's must-haves in words, for cards, job pages and the agents.
export function fitNeedsText(job) {
  return JOB_FIT[job.id].needs.map((need) => {
    const text = need.any.map(optionLabel).join(" or ");
    return need.soft ? `${text} (helps, can be discussed)` : text;
  });
}

function listOf(raw, field, allowed, label) {
  if (raw === undefined || raw === null || raw === "") return { ok: true, value: [] };
  const list = Array.isArray(raw) ? raw : [raw];
  const value = [];
  for (const item of list) {
    const id = String(item).trim();
    if (!id) continue;
    if (!(id in allowed)) {
      return {
        ok: false, field,
        reason: `"${id}" is not a valid ${label}. Allowed: ${Object.keys(allowed).join(", ")}.`,
      };
    }
    if (!value.includes(id)) value.push(id);
  }
  return { ok: true, value };
}

// Checks a fit profile without changing anything. Every field is optional.
export function normalizeProfile(raw = {}) {
  for (const key of Object.keys(raw)) {
    if (!FIT_PROFILE_KEYS.includes(key)) {
      return { ok: false, field: key, reason: `Unknown profile field "${key}". The fit check takes no names or contact details.` };
    }
  }
  const german = String(raw.german ?? "").trim();
  if (german && !(german in GERMAN_LEVELS)) {
    return { ok: false, field: "german", reason: `"${german}" is not a valid German level. Allowed: ${GERMAN_ORDER.join(", ")}.` };
  }
  const training = String(raw.training ?? "").trim();
  if (training && training !== "none" && !(training in TRAININGS)) {
    return { ok: false, field: "training", reason: `"${training}" is not a valid training. Allowed: none, ${Object.keys(TRAININGS).join(", ")}.` };
  }
  const hours = String(raw.hours ?? "").trim();
  if (hours && !["full-time", "part-time"].includes(hours)) {
    return { ok: false, field: "hours", reason: `"${hours}" is not valid. Allowed: full-time, part-time.` };
  }
  const profile = { german: german || "", training: training === "none" ? "" : training, hours };
  const lists = [
    ["licences", LICENCES, "licence"],
    ["experience", EXPERIENCE, "experience area"],
    ["shifts", SHIFTS, "shift pattern"],
    ["locations", LOCATIONS, "location"],
  ];
  for (const [field, allowed, label] of lists) {
    const checked = listOf(raw[field], field, allowed, label);
    if (!checked.ok) return checked;
    profile[field] = checked.value;
  }
  return { ok: true, profile };
}

function hasOption(profile, option) {
  const [kind, id] = option.split(":");
  if (kind === "licence") return profile.licences.includes(id);
  if (kind === "training") return profile.training === id;
  return profile.experience.includes(id);
}

const VERDICTS = {
  "fits": "Fits",
  "fits-with-gaps": "Fits, with something to talk about",
  "not-yet": "Does not fit yet",
};

// The verdict for one job and one profile, with every reason.
export function fitForJob(job, profile) {
  const fit = JOB_FIT[job.id];
  const branch = branchFor(job);
  const blockers = [];
  const gaps = [];
  const matches = [];

  if (profile.locations.length && !profile.locations.includes(job.location)) {
    blockers.push(`The job is in ${LOCATIONS[job.location].name}, which is not one of the places you named.`);
  }
  if (profile.shifts.length && !profile.shifts.includes(job.shift)) {
    blockers.push(`The job is "${SHIFTS[job.shift]}", which is not one of the shift patterns you can work.`);
  } else if (profile.shifts.length) {
    matches.push(`Shift pattern fits: ${SHIFTS[job.shift]}.`);
  }
  if (profile.hours && job.hours !== "full-or-part-time" && job.hours !== profile.hours) {
    blockers.push(`The job is ${HOURS[job.hours].toLowerCase()}, you are looking for ${profile.hours}.`);
  }

  const needed = GERMAN_ORDER.indexOf(fit.german);
  if (profile.german) {
    const have = GERMAN_ORDER.indexOf(profile.german);
    if (have >= needed) {
      matches.push(`Your German (${profile.german === "none" ? "none yet" : profile.german}) is enough; the job needs ${fit.german}.`);
    } else if (needed - have === 1) {
      gaps.push(`The job needs German at ${fit.german}, one level above yours. Ask the branch whether a course alongside the job is possible.`);
    } else {
      blockers.push(`The job needs German at ${fit.german}. A German course first would open this job up.`);
    }
  } else {
    gaps.push(`The job needs German at ${fit.german}. You did not say your level.`);
  }

  for (const need of fit.needs) {
    const text = need.any.map(optionLabel).join(" or ");
    if (need.any.some((option) => hasOption(profile, option))) {
      matches.push(`You have: ${text}.`);
    } else if (need.soft) {
      gaps.push(`${text} helps here. The branch can tell you whether you can start without it.`);
    } else {
      blockers.push(`The job needs: ${text}.`);
    }
  }

  const verdict = blockers.length ? "not-yet" : gaps.length ? "fits-with-gaps" : "fits";
  return {
    ...jobSummary(job),
    verdict,
    verdictText: VERDICTS[verdict],
    matches,
    gaps,
    blockers,
    nextStep: verdict === "not-yet"
      ? `If you think it could still work, call ${branch.contact} at the ${branch.name}: ${branch.phone}.`
      : `Apply on the job page, or call ${branch.contact} at the ${branch.name}: ${branch.phone}.`,
  };
}

// Checks every open job against an anonymous profile. Best matches first.
export function checkFit(raw, today = todayIso()) {
  const checked = normalizeProfile(raw);
  if (!checked.ok) return checked;
  const rank = { "fits": 0, "fits-with-gaps": 1, "not-yet": 2 };
  const results = JOBS
    .filter((job) => isOpen(job, today))
    .map((job) => fitForJob(job, checked.profile))
    .sort((a, b) => rank[a.verdict] - rank[b.verdict]
      || a.gaps.length - b.gaps.length
      || a.blockers.length - b.blockers.length
      || a.id.localeCompare(b.id));
  const count = (v) => results.filter((r) => r.verdict === v).length;
  return {
    ok: true,
    today,
    profile: checked.profile,
    summary: { fits: count("fits"), fitsWithGaps: count("fits-with-gaps"), notYet: count("not-yet") },
    note: "This check compares stated requirements only. It does not decide about anyone; the branch always has the last word.",
    results,
  };
}

// Checks an application without changing anything. Same rules for the form and the agent.
export function checkApplication(input, today = todayIso()) {
  const job = JOBS.find((j) => j.id === input.jobId);
  if (!job) return { ok: false, field: "jobId", reason: "This job does not exist." };
  if (!isOpen(job, today)) {
    return { ok: false, field: "jobId", reason: "This job is no longer advertised." };
  }
  const clean = (v) => String(v ?? "").trim().replace(/\s+/g, " ");
  const application = {
    jobId: job.id,
    firstName: clean(input.firstName),
    lastName: clean(input.lastName),
    email: clean(input.email),
    phone: clean(input.phone),
    availableFrom: clean(input.availableFrom),
    message: String(input.message ?? "").trim(),
    source: clean(input.source) || "website",
  };
  if (!application.firstName) return { ok: false, field: "firstName", reason: "Please enter your first name." };
  if (!application.lastName) return { ok: false, field: "lastName", reason: "Please enter your last name." };
  if (application.firstName.length > 60 || application.lastName.length > 60) {
    return { ok: false, field: application.firstName.length > 60 ? "firstName" : "lastName", reason: "Names can be at most 60 characters long." };
  }
  if (!application.email && !application.phone) {
    return { ok: false, field: "phone", reason: "Please enter a phone number or an email address so we can get back to you." };
  }
  if (application.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(application.email)) {
    return { ok: false, field: "email", reason: "The email address does not look complete." };
  }
  if (application.phone) {
    if (!/^[+0-9 ()/-]+$/.test(application.phone)) {
      return { ok: false, field: "phone", reason: "The phone number can only contain digits, spaces and + ( ) / -." };
    }
    const digits = application.phone.replace(/\D/g, "").length;
    if (digits < 6 || digits > 15) {
      return { ok: false, field: "phone", reason: "The phone number must have 6 to 15 digits." };
    }
  }
  if (application.availableFrom && !/^\d{4}-\d{2}-\d{2}$/.test(application.availableFrom)) {
    return { ok: false, field: "availableFrom", reason: "Please give the date as YYYY-MM-DD." };
  }
  if (application.message.length > 1000) {
    return { ok: false, field: "message", reason: "The message can be at most 1000 characters long." };
  }
  if (!/^[a-z0-9-]{1,40}$/.test(application.source)) application.source = "website";
  if (input.privacy !== true) {
    return { ok: false, field: "privacy", reason: "Please confirm that you have read the privacy note." };
  }
  return { ok: true, application, job: jobSummary(job) };
}
