#!/usr/bin/env node
// Builds the static pages of Website A from website-a/data/jobs.js.
//
//   node tools/build-site.mjs                      # local, base http://localhost:8080
//   node tools/build-site.mjs --base-url https://jobs.example.org
//   node tools/build-site.mjs --indexable          # without noindex (real jobs only!)
//
// Writes: index.html, notes.html, jobs/<slug>/index.html, jobs.json, llms.txt,
// sitemap.xml, robots.txt. Hand-written files (data/, js/, styles.css, favicon.svg, the
// agent files) are left alone. The agent network is built by `npm run build:network`.

import { mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { icon } from "./icons.mjs";
import {
  COMPANY, JOBS, CATEGORIES, SHIFTS, HOURS, LOCATIONS,
  GERMAN_LEVELS, LICENCES, TRAININGS, EXPERIENCE,
  formatDate, jobPath, branchFor, jobSummary, isOpen, todayIso,
} from "../website-a/js/jobs.js";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..", "website-a");

const args = process.argv.slice(2);
const baseArg = args.includes("--base-url") ? args[args.indexOf("--base-url") + 1] : "";
const BASE = (baseArg || "http://localhost:8080").replace(/\/+$/, "");
const INDEXABLE = args.includes("--indexable");
const TODAY = todayIso();

const esc = (value) => String(value)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const jsonLd = (data) => JSON.stringify(data, null, 2).replace(/</g, "\\u003c");

const openJobs = JOBS.filter((job) => isOpen(job, TODAY))
  .sort((a, b) => b.datePosted.localeCompare(a.datePosted) || a.id.localeCompare(b.id));

const locationsWithJobs = Object.entries(LOCATIONS)
  .map(([id, loc]) => ({ id, name: loc.name, count: openJobs.filter((j) => j.location === id).length }))
  .filter((loc) => loc.count > 0);

const benefitTexts = COMPANY.benefits.map((b) => `${b.title}: ${b.text}`);

// ---------- shared parts ----------

function layout({ title, description, canonical, prefix, body, head = "", scripts = "", bodyClass = "" }) {
  const robots = INDEXABLE ? "index, follow" : "noindex, follow";
  const branches = Object.values(COMPANY.branches);
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <meta name="robots" content="${robots}">
  <link rel="canonical" href="${esc(canonical)}">
  <link rel="icon" href="${prefix}favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="${prefix}styles.css">
  <link rel="alternate" type="application/json" href="${prefix}jobs.json" title="All jobs as JSON">
${head}</head>
<body${bodyClass ? ` class="${bodyClass}"` : ""}>
  <a class="skip-link" href="#content">Skip to content</a>
  <p class="demo-bar">Demo: ${esc(COMPANY.name)} is a made-up company and all jobs are examples. Applications are not sent anywhere.</p>
  <header class="site-header">
    <div class="wrap header-inner">
      <a class="brand" href="${prefix}" aria-label="${esc(COMPANY.name)}, home">
        <img src="${prefix}favicon.svg" alt="" width="30" height="30">
        <span>${esc(COMPANY.name)}</span>
      </a>
      <nav class="main-nav" aria-label="Main">
        <a href="${prefix}#fit">Check your fit</a>
        <a href="${prefix}#assistant">Assistant</a>
        <a href="${prefix}#benefits">Benefits</a>
        <a href="${prefix}#contact">Contact</a>
      </nav>
      <a class="button button-pill" href="${prefix}#jobs">${icon("suche", 18)}<span>Find jobs</span></a>
    </div>
  </header>
  <main id="content">
${body}
  </main>
  <footer class="site-footer">
    <div class="wrap footer-grid">
      <div>
        <h2>Company</h2>
        <p>${esc(COMPANY.legalName)}<br>${esc(branches[0].street)}<br>${esc(branches[0].postalCode)} ${esc(branches[0].city)}, Germany</p>
      </div>
      <div>
        <h2>Contact</h2>
        <p>Email: ${esc(COMPANY.email)}</p>
        ${branches.map((b) => `<p>${esc(b.city)}: ${esc(b.phone)}</p>`).join("\n        ")}
      </div>
      <div>
        <h2>Jobs by location</h2>
        <ul>
          ${locationsWithJobs.map((l) => `<li><a href="${prefix}?location=${l.id}#jobs">Jobs in ${esc(l.name)}</a></li>`).join("\n          ")}
        </ul>
      </div>
      <div>
        <h2>For machines</h2>
        <ul>
          <li><a href="${prefix}jobs.json">All jobs as JSON</a></li>
          <li><a href="${prefix}llms.txt">llms.txt</a></li>
          <li><a href="${prefix}agent-manifest.json">Agent manifest</a></li>
          <li><a href="${prefix}sitemap.xml">Sitemap</a></li>
          <li><a href="${prefix}notes.html">Notes &amp; privacy</a></li>
        </ul>
      </div>
    </div>
    <div class="wrap footer-note">
      <p>Demo for the Open Agentic Web Challenge. Company, people, addresses, phone numbers and jobs are made up.</p>
    </div>
  </footer>
${scripts}</body>
</html>
`;
}

function section({ id, eyebrow, title, lead = "", inner, className = "" }) {
  return `    <section${id ? ` id="${id}"` : ""} class="section ${className}" aria-labelledby="${id}-title">
      <div class="wrap">
        <div class="section-head">
          <p class="eyebrow">${esc(eyebrow)}</p>
          <h2 id="${id}-title">${esc(title)}</h2>
          ${lead ? `<p class="lead">${esc(lead)}</p>` : ""}
        </div>
${inner}
      </div>
    </section>`;
}

function benefitsSection() {
  return section({
    id: "benefits",
    eyebrow: "What we offer",
    title: `Your benefits at ${COMPANY.name}`,
    lead: "You get a permanent contract and one person who looks after you. That holds for every assignment.",
    inner: `        <ul class="benefit-grid">
          ${COMPANY.benefits.map((b) => `<li class="benefit">
            ${icon(b.icon, 40)}
            <h3>${esc(b.title)}</h3>
            <p>${esc(b.text)}</p>
          </li>`).join("\n          ")}
        </ul>`,
  });
}

function stepsSection(prefix) {
  return section({
    id: "how-it-works",
    eyebrow: "Applying made easy",
    title: "Four steps to your new job",
    className: "section-muted",
    inner: `        <ol class="steps">
          ${COMPANY.steps.map((s) => `<li class="step">
            <span class="step-icon">${icon(s.icon, 34)}</span>
            <h3>${esc(s.title)}</h3>
            <p>${esc(s.text)}</p>
          </li>`).join("\n          ")}
        </ol>
        <p class="center"><a class="button" href="${prefix}#jobs">Find a matching job ${icon("pfeil", 18)}</a></p>`,
  });
}

function checkboxes(name, list) {
  return Object.entries(list).map(([value, label]) => `<label class="chip">
              <input type="checkbox" name="${name}" value="${esc(value)}">
              <span>${esc(typeof label === "string" ? label : label.name)}</span>
            </label>`).join("\n            ");
}

function fitSection() {
  const shortLicences = {
    "forklift": "Forklift licence",
    "car-b": "Car licence (B)",
    "ce-code95": "HGV licence CE + Code 95",
    "driver-card": "Driver card",
    "mag-welder": "MAG welder",
    "food-hygiene": "Food hygiene certificate",
  };
  return section({
    id: "fit",
    eyebrow: "No name, no CV",
    title: "Check which jobs fit you",
    lead: "Tell us what you bring. We compare it with what each job really needs and show you why it fits, or what is missing. Nothing you enter leaves this page.",
    inner: `        <form id="fit-form" class="fit-form" novalidate>
          <div class="fit-grid">
            <div class="field">
              <label for="fit-german">Your German</label>
              <select id="fit-german" name="german">
                ${options(GERMAN_LEVELS, "Choose your level")}
              </select>
            </div>
            <div class="field">
              <label for="fit-training">Vocational training</label>
              <select id="fit-training" name="training">
                <option value="">None or not listed</option>
                ${Object.entries(TRAININGS).map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join("\n                ")}
              </select>
            </div>
            <div class="field">
              <label for="fit-hours">Hours</label>
              <select id="fit-hours" name="hours">
                <option value="">Full-time or part-time</option>
                <option value="full-time">Full-time</option>
                <option value="part-time">Part-time</option>
              </select>
            </div>
            <div class="field">
              <label for="fit-location">Where</label>
              <select id="fit-location" name="locations">
                ${options(LOCATIONS, "Anywhere in Franconia")}
              </select>
            </div>
          </div>
          <fieldset class="chips">
            <legend>Licences and certificates</legend>
            ${checkboxes("licences", shortLicences)}
          </fieldset>
          <fieldset class="chips">
            <legend>Work you have done before</legend>
            ${checkboxes("experience", EXPERIENCE)}
          </fieldset>
          <fieldset class="chips">
            <legend>Shifts you can work</legend>
            ${checkboxes("shifts", SHIFTS)}
          </fieldset>
          <p id="fit-error" class="form-error" role="alert" hidden></p>
          <div class="fit-actions">
            <button type="submit" class="button">Check my fit ${icon("pfeil", 18)}</button>
            <span class="hint">Leave out anything you are unsure about.</span>
          </div>
        </form>
        <div id="fit-result" class="fit-result" aria-live="polite" tabindex="-1" hidden></div>`,
  });
}

function options(list, label) {
  return [`<option value="">${esc(label)}</option>`]
    .concat(Object.entries(list).map(([value, item]) =>
      `<option value="${esc(value)}">${esc(typeof item === "string" ? item : item.name)}</option>`))
    .join("\n                ");
}

// ---------- home page ----------

function jobCard(job) {
  const s = jobSummary(job);
  return `          <li class="job-card" data-job-id="${esc(job.id)}">
            <a class="job-card-link" href="${esc(jobPath(job))}">
              <span class="job-card-title">${esc(job.title)}</span>
              <span class="job-card-place">${esc(s.location)}</span>
              <span class="job-card-facts">${esc(s.shift)} · ${esc(s.hours)} · ${esc(s.pay)}</span>
              <span class="job-card-date">${esc(formatDate(job.datePosted))}</span>
            </a>
          </li>`;
}

function indexPage() {
  const itemList = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `Open jobs at ${COMPANY.name}`,
    itemListElement: openJobs.map((job, i) => ({
      "@type": "ListItem", position: i + 1, url: `${BASE}/${jobPath(job)}`, name: job.title,
    })),
  };

  const body = `    <section class="hero" aria-labelledby="hero-title">
      <div class="wrap">
        <p class="eyebrow eyebrow-light">Staffing agency in ${esc(COMPANY.region)}, Germany</p>
        <h1 id="hero-title">Your next job in ${esc(COMPANY.region)}</h1>
        <p class="hero-lead">${openJobs.length} open jobs in warehousing, production, technical trades and offices. Permanent contract, pay by collective agreement, apply in two minutes.</p>
        <form id="job-filter" class="searchbar" action="./#jobs" method="get" role="search">
          <label class="visually-hidden" for="f-q">What are you looking for?</label>
          <input id="f-q" name="q" type="search" maxlength="80" placeholder="What are you looking for? e.g. forklift" autocomplete="off">
          <label class="visually-hidden" for="f-location">Location</label>
          <select id="f-location" name="location">
                ${options(LOCATIONS, "All locations")}
          </select>
          <button type="submit" class="button button-accent">Find jobs</button>
        </form>
      </div>
    </section>

    <section id="jobs" class="section jobs" aria-labelledby="jobs-title">
      <div class="wrap">
        <div class="jobs-head">
          <h2 id="jobs-title"><span id="result-count" aria-live="polite">${openJobs.length} open jobs</span></h2>
          <div class="filters">
            <label for="f-category" class="visually-hidden">Job category</label>
            <select id="f-category" name="category" form="job-filter">
                ${options(CATEGORIES, "All categories")}
            </select>
            <label for="f-shift" class="visually-hidden">Shift</label>
            <select id="f-shift" name="shift" form="job-filter">
                ${options(SHIFTS, "All shift patterns")}
            </select>
            <label for="f-hours" class="visually-hidden">Working hours</label>
            <select id="f-hours" name="hours" form="job-filter">
                ${options(HOURS, "Full-time and part-time")}
            </select>
            <a id="filter-reset" class="text-link" href="./#jobs" hidden>Clear filters</a>
          </div>
        </div>
        <ul id="job-list" class="job-list">
${openJobs.map(jobCard).join("\n")}
        </ul>
        <div id="no-results" class="no-results" hidden>
          <p><strong>No matching job found.</strong></p>
          <p>Try leaving out a filter, or give us a call. We often have jobs before they go online.</p>
        </div>
      </div>
    </section>

${fitSection()}

    <section id="assistant" class="section section-muted assistant" aria-labelledby="assistant-heading">
      <div class="wrap">
        <div class="section-head">
          <p class="eyebrow">Open agentic web</p>
          <h2 id="assistant-heading">Ask ${esc(COMPANY.name)}</h2>
        </div>
        <p>This assistant runs in your browser, on the AI model and key you choose. It searches our open jobs, shows the matches in the list above and knows how to reach our branches.</p>
        <p class="assistant-note">Free to use: this demo pays for the AI. Your messages and this page's data go to Anthropic's Claude through our server, which keeps no copy of them; you can use your own key instead in the settings below. You confirm anything that cannot be undone before it happens.</p>
        <p id="assistant-status" role="status">Connecting the assistant… If this message stays, the assistant could not load. You can still use the page directly.</p>
        <div id="agent-app">
          <div data-ns-slot="header"></div>
          <div class="assistant-panels">
            <div data-ns-slot="chat"></div>
            <div data-ns-slot="agents"></div>
          </div>
          <div data-ns-slot="settings"></div>
        </div>
      </div>
    </section>

${benefitsSection()}

${stepsSection("")}

    <section id="contact" class="section" aria-labelledby="contact-title">
      <div class="wrap">
        <div class="section-head">
          <p class="eyebrow">We are here for you</p>
          <h2 id="contact-title">Contact</h2>
        </div>
        <div class="branch-grid">
          ${Object.values(COMPANY.branches).map((b) => `<div class="branch">
            <h3>${esc(b.name)}</h3>
            <p>${esc(b.street)}<br>${esc(b.postalCode)} ${esc(b.city)}</p>
            <p>${esc(b.contact)}, ${esc(b.contactRole)}<br>Phone: ${esc(b.phone)}<br>Email: ${esc(COMPANY.email)}</p>
            <p class="muted">${esc(b.hours)}</p>
          </div>`).join("\n          ")}
        </div>
      </div>
    </section>`;

  return layout({
    title: `Jobs in ${COMPANY.region} | ${COMPANY.name} (demo)`,
    description: `${openJobs.length} open jobs in ${COMPANY.region}, Germany: warehouse, production, metal and electrical, drivers, office. Apply directly with ${COMPANY.name}.`,
    canonical: `${BASE}/`,
    prefix: "",
    body,
    head: `  <link rel="stylesheet" href="assistant.css">\n  <script type="application/ld+json">\n${jsonLd(itemList)}\n  </script>\n`,
    scripts: `  <script type="module" src="js/board.js"></script>\n  <script type="module" src="js/fit.js"></script>\n  <script type="module" src="site.js"></script>\n`,
  });
}

// ---------- job page ----------

function employmentType(job) {
  if (job.hours === "full-time") return ["FULL_TIME"];
  if (job.hours === "part-time") return ["PART_TIME"];
  return ["FULL_TIME", "PART_TIME"];
}

function jobPostingLd(job) {
  const loc = LOCATIONS[job.location];
  const list = (items) => `<ul>${items.map((a) => `<li>${esc(a)}</li>`).join("")}</ul>`;
  const description = [
    `<p>${esc(job.summary)}</p>`,
    `<p>Assignment: ${esc(job.assignment)} in ${esc(loc.name)}.</p>`,
    `<h3>Your tasks</h3>${list(job.tasks)}`,
    `<h3>What you bring</h3>${list(job.requirements)}`,
    `<h3>What we offer</h3>${list([...benefitTexts, ...job.perks])}`,
  ].join("");
  return {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: job.title,
    description,
    identifier: { "@type": "PropertyValue", name: COMPANY.name, value: job.id },
    datePosted: job.datePosted,
    validThrough: `${job.validThrough}T23:59:59+01:00`,
    employmentType: employmentType(job),
    hiringOrganization: { "@type": "Organization", name: COMPANY.legalName, sameAs: `${BASE}/` },
    jobLocation: {
      "@type": "Place",
      address: {
        "@type": "PostalAddress",
        addressLocality: loc.name,
        postalCode: loc.postalCode,
        addressRegion: "Bavaria",
        addressCountry: "DE",
      },
    },
    baseSalary: {
      "@type": "MonetaryAmount",
      currency: "EUR",
      value: { "@type": "QuantitativeValue", minValue: job.payFrom / 100, unitText: "HOUR" },
    },
    directApply: true,
    url: `${BASE}/${jobPath(job)}`,
  };
}

function fact(iconName, label, value) {
  return `<div class="fact">${icon(iconName, 30)}<dl><dt>${esc(label)}</dt><dd>${value}</dd></dl></div>`;
}

function jobPage(job) {
  const s = jobSummary(job);
  const branch = branchFor(job);
  const prefix = "../../";
  const facts = [
    fact("ort", "Location", esc(s.location)),
    fact("zeit", "Working hours", `${esc(s.hours)}, ${esc(job.weeklyHours)} hrs/week`),
    fact("schicht", "Shift", esc(s.shift)),
    fact("lohn", "Pay", `${esc(s.pay)}<small>${esc(s.payBasis)}</small>`),
    fact("start", "Start", esc(s.start)),
    fact("uebernahme", "Direct hire", esc(s.directHire)),
    fact("person", "German needed", esc(s.germanNeeded)),
  ].join("\n              ");
  const ticks = (items) => `<ul class="ticks">${items.map((a) => `<li>${esc(a)}</li>`).join("")}</ul>`;

  const body = `    <div class="job-hero">
      <div class="wrap">
        <nav class="breadcrumb" aria-label="Breadcrumb">
          <a href="${prefix}#jobs">All jobs</a><span aria-hidden="true">/</span><a href="${prefix}?location=${esc(job.location)}#jobs">Jobs in ${esc(s.location)}</a>
        </nav>
        <h1>${esc(job.title)}</h1>
        <p class="job-hero-meta">${esc(s.location)} · ${esc(s.category)} · Job no. ${esc(job.id)}</p>
      </div>
    </div>

    <article class="wrap job-layout" data-job-id="${esc(job.id)}">
      <div class="job-main">
        <section class="facts-card" aria-label="Key facts">
          <div class="facts">
              ${facts}
          </div>
          ${job.allowances.length ? `<p class="facts-extra">${icon("zulage", 18)} Allowances: ${esc(job.allowances.join(", "))}</p>` : ""}
        </section>

        <div class="job-body">
          <p class="job-intro">${esc(job.summary)}</p>
          <p><strong>Your assignment:</strong> ${esc(job.assignment)} in ${esc(s.location)}. You are employed by ${esc(COMPANY.name)} on a permanent contract, and we stay with you throughout the assignment.</p>

          <h2>Your tasks</h2>
          ${ticks(job.tasks)}

          <h2>What you bring</h2>
          ${ticks(job.requirements)}
          <p class="fit-note">Not sure it fits? <a href="${prefix}#fit">Check your fit</a> without giving your name, or <a href="${prefix}#assistant">ask our assistant</a>.</p>

          <h2>What we offer</h2>
          ${ticks([...COMPANY.benefits.map((b) => b.title), ...job.perks])}
        </div>

        <section id="apply" class="apply" aria-labelledby="apply-title">
          <p class="eyebrow">Application</p>
          <h2 id="apply-title">Apply in two minutes</h2>
          <p>No cover letter, no CV. We call you back within two working days.</p>
          <form id="application-form" novalidate>
            <input type="hidden" name="jobId" value="${esc(job.id)}">
            <input type="hidden" name="source" value="website">
            <div class="form-grid">
              <div class="field">
                <label for="a-first-name">First name *</label>
                <input id="a-first-name" name="firstName" autocomplete="given-name" maxlength="60" required>
              </div>
              <div class="field">
                <label for="a-last-name">Last name *</label>
                <input id="a-last-name" name="lastName" autocomplete="family-name" maxlength="60" required>
              </div>
              <div class="field">
                <label for="a-phone">Phone</label>
                <input id="a-phone" name="phone" type="tel" autocomplete="tel" maxlength="30">
              </div>
              <div class="field">
                <label for="a-email">Email</label>
                <input id="a-email" name="email" type="email" autocomplete="email" maxlength="120">
              </div>
              <div class="field">
                <label for="a-available">Available from</label>
                <input id="a-available" name="availableFrom" type="date">
              </div>
              <div class="field field-wide">
                <label for="a-message">Message (optional)</label>
                <textarea id="a-message" name="message" rows="3" maxlength="1000" placeholder="e.g. I have a forklift licence, early shifts only"></textarea>
              </div>
            </div>
            <p class="hint">A phone number or an email address is enough. Fields marked * are required.</p>
            <label class="check">
              <input type="checkbox" name="privacy" value="yes" required>
              <span>I have read the <a href="${prefix}notes.html#privacy">privacy note</a>.</span>
            </label>
            <p id="application-error" class="form-error" role="alert" hidden></p>
            <button type="submit" class="button">Send application (demo)</button>
          </form>
          <div id="application-result" class="apply-result" tabindex="-1" hidden></div>
        </section>
      </div>

      <aside class="job-aside">
        <div class="contact-box">
          <h2>Interested?</h2>
          <a class="button button-block" href="#apply">Apply now</a>
          <h3>Your contact</h3>
          <p><strong>${esc(branch.contact)}</strong><br>${esc(branch.contactRole)}</p>
          <p>${esc(branch.name)}<br>${esc(branch.street)}<br>${esc(branch.postalCode)} ${esc(branch.city)}</p>
          <p>Phone: ${esc(branch.phone)}<br>Email: ${esc(COMPANY.email)}</p>
          <p class="muted">Please quote job no. ${esc(job.id)}.</p>
        </div>
        <p class="aside-dates">Posted on ${esc(formatDate(job.datePosted))}<br>Apply by ${esc(formatDate(job.validThrough))}</p>
      </aside>
    </article>

${stepsSection(prefix)}

    <div class="sticky-apply">
      <a class="button button-block" href="#apply">Apply now</a>
    </div>`;

  return layout({
    title: `${job.title} in ${s.location} | ${COMPANY.name} (demo)`,
    description: `${job.title} in ${s.location}: ${s.pay}, ${s.shift}, ${s.hours}. ${job.summary}`,
    canonical: `${BASE}/${jobPath(job)}`,
    prefix,
    body,
    bodyClass: "page-job",
    head: `  <script type="application/ld+json">\n${jsonLd(jobPostingLd(job))}\n  </script>\n`,
    scripts: `  <script type="module" src="${prefix}js/job-page.js"></script>\n`,
  });
}

// ---------- notes ----------

function notesPage() {
  const body = `    <div class="job-hero">
      <div class="wrap">
        <h1>Notes &amp; privacy</h1>
      </div>
    </div>
    <section class="section prose">
      <div class="wrap narrow">
        <h2>This is a demo</h2>
        <p>${esc(COMPANY.name)} is a made-up staffing agency. The site is built for the Open Agentic Web Challenge and shows how a careers site can be read by people and AI agents alike. All jobs, people, addresses, phone numbers and pay rates are examples.</p>
        <h2 id="privacy">What happens to your details</h2>
        <p>The application form on the job pages sends nothing. Your details stay only in the memory of this browser tab and are gone as soon as you reload or close the page.</p>
        <p>The fit check on the home page runs in your browser. What you tick there is not sent anywhere.</p>
        <h2 id="assistant">The assistant</h2>
        <p>The assistant on the home page runs in your browser. This demo pays for the AI: your messages, and the page data the assistant reads to answer them, go through our server to Anthropic's Claude. Our server keeps no copy of them. If you add your own key in the assistant's settings instead, your messages go to the provider you chose; your key stays in this browser's local storage until you delete it there.</p>
        <p>Other agentic websites may ask this site's assistant about jobs, for example a job counselling site on behalf of a job seeker, after their visitor agrees. Their request runs in their visitor's browser and can only search jobs and run the fit check. It never reaches an application form.</p>
        <p>The site loads no fonts, scripts or images from other servers.</p>
        <h2>For machines</h2>
        <p>All jobs are also available as <a href="jobs.json">jobs.json</a>, and there is a summary for AI systems in <a href="llms.txt">llms.txt</a>. Every job page contains structured data following schema.org/JobPosting. The assistant's agent network is public: <a href="agent-manifest.json">agent-manifest.json</a> and <a href="muster_personal.network.json">muster_personal.network.json</a>, following the Open Agentic Web specification.</p>
      </div>
    </section>`;
  return layout({
    title: `Notes & privacy | ${COMPANY.name} (demo)`,
    description: `Notes on the ${COMPANY.name} demo site and on how application details are handled.`,
    canonical: `${BASE}/notes.html`,
    prefix: "",
    body,
  });
}

// ---------- machine-readable files ----------

function jobsJson() {
  return JSON.stringify({
    note: "Demo data. The company and all jobs are made up.",
    company: {
      name: COMPANY.legalName,
      region: `${COMPANY.region}, Germany`,
      collectiveAgreement: COMPANY.collectiveAgreement,
      email: COMPANY.email,
      branches: Object.values(COMPANY.branches).map((b) => ({
        name: b.name, address: `${b.street}, ${b.postalCode} ${b.city}`,
        phone: b.phone, contact: b.contact, hours: b.hours,
      })),
      benefits: benefitTexts,
    },
    updated: TODAY,
    count: openJobs.length,
    jobs: openJobs.map((job) => {
      const { path, ...s } = jobSummary(job);
      return {
        ...s,
        url: `${BASE}/${path}`,
        applyUrl: `${BASE}/${path}?source=ai-assistant#apply`,
        tasks: job.tasks,
        requirements: job.requirements,
        perks: job.perks,
        payFromCents: job.payFrom,
        datePosted: job.datePosted,
        validThrough: job.validThrough,
      };
    }),
  }, null, 2) + "\n";
}

function llmsTxt() {
  return [
    `# ${COMPANY.name} (demo)`,
    "",
    `> Made-up staffing agency in ${COMPANY.region}, Germany, with ${openJobs.length} example jobs in warehousing, production, metal and electrical trades, transport and offices. Permanent employment contract under the ${COMPANY.collectiveAgreement}. Demo for the Open Agentic Web Challenge: these are not real jobs.`,
    "",
    "Apply without a CV through the form on each job page (section #apply). For applications made through an AI assistant, please add the parameter ?source=ai-assistant.",
    "",
    "## Jobs",
    "",
    ...openJobs.map((job) => {
      const s = jobSummary(job);
      return `- [${job.title}, ${s.location}](${BASE}/${s.path}): ${s.pay}, ${s.shift}, ${s.hours}, start: ${s.start}. ${job.summary}`;
    }),
    "",
    "## Agent network",
    "",
    `- Network URL for other agentic websites: ${BASE}/muster_personal (manifest: ${BASE}/agent-manifest.json). It can search jobs and run an anonymous fit check (german level, licences, vocational training, experience, shifts, hours, locations).`,
    "",
    "## Data",
    "",
    `- [jobs.json](${BASE}/jobs.json): all open jobs with pay, shift, working hours, tasks and requirements`,
    `- [Notes & privacy](${BASE}/notes.html)`,
    "",
  ].join("\n");
}

function sitemap() {
  const urls = [
    { loc: `${BASE}/`, lastmod: TODAY },
    ...openJobs.map((job) => ({ loc: `${BASE}/${jobPath(job)}`, lastmod: job.datePosted })),
    { loc: `${BASE}/notes.html`, lastmod: TODAY },
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${esc(u.loc)}</loc><lastmod>${u.lastmod}</lastmod></url>`).join("\n")}
</urlset>
`;
}

function robots() {
  return `User-agent: *
Allow: /

Sitemap: ${BASE}/sitemap.xml
`;
}

// ---------- write ----------

async function main() {
  // Remove old job pages so expired jobs do not stay behind.
  await rm(join(SITE, "jobs"), { recursive: true, force: true });
  const files = {
    "index.html": indexPage(),
    "notes.html": notesPage(),
    "jobs.json": jobsJson(),
    "llms.txt": llmsTxt(),
    "sitemap.xml": sitemap(),
    "robots.txt": robots(),
  };
  for (const job of openJobs) files[join(jobPath(job), "index.html")] = jobPage(job);
  for (const [name, content] of Object.entries(files)) {
    const path = join(SITE, name);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, content);
  }
  console.log(`OK: ${Object.keys(files).length} files (${openJobs.length} job pages), base ${BASE}${INDEXABLE ? "" : ", noindex"}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
