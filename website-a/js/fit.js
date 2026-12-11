// Home page: the fit check form. It runs checkFit from jobs.js in the browser and sends
// nothing. The assistant and other agent sites call the same checkFit.

import { checkFit, FIT_PROFILE_KEYS } from "./jobs.js";

const form = document.getElementById("fit-form");
const result = document.getElementById("fit-result");
const error = document.getElementById("fit-error");

function readForm() {
  const data = new FormData(form);
  const profile = {};
  for (const key of FIT_PROFILE_KEYS) {
    const values = data.getAll(key).map(String).filter(Boolean);
    if (!values.length) continue;
    profile[key] = ["german", "training", "hours"].includes(key) ? values[0] : values;
  }
  return profile;
}

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function list(items, className) {
  const ul = el("ul", "", className);
  for (const item of items) ul.append(el("li", item));
  return ul;
}

function card(job) {
  const li = el("li", "", `fit-card fit-${job.verdict}`);
  const head = el("div", "", "fit-card-head");
  const link = el("a", job.title, "fit-card-title");
  link.href = job.path;
  head.append(link, el("span", job.verdictText, "fit-badge"));
  li.append(
    head,
    el("p", `${job.location} · ${job.shift} · ${job.hours} · ${job.pay}`, "fit-card-facts"),
  );
  if (job.blockers.length) li.append(list(job.blockers, "fit-list fit-list-blockers"));
  if (job.gaps.length) li.append(list(job.gaps, "fit-list fit-list-gaps"));
  if (job.matches.length) li.append(list(job.matches, "fit-list fit-list-matches"));
  li.append(el("p", job.nextStep, "fit-next"));
  return li;
}

function render(answer) {
  const good = answer.results.filter((job) => job.verdict !== "not-yet");
  const notYet = answer.results.filter((job) => job.verdict === "not-yet");
  const { fits, fitsWithGaps, notYet: n } = answer.summary;
  const parts = [
    el("h3", good.length
      ? `${fits} ${fits === 1 ? "job fits" : "jobs fit"}, ${fitsWithGaps} more with something to talk about`
      : "No job fits all your answers yet"),
    el("p", answer.note, "muted"),
  ];
  if (good.length) {
    const ul = el("ul", "", "fit-cards");
    for (const job of good) ul.append(card(job));
    parts.push(ul);
  }
  if (notYet.length) {
    const more = el("details", "", "fit-more");
    more.append(el("summary", `${n} ${n === 1 ? "job does" : "jobs do"} not fit yet, and why`));
    const ul = el("ul", "", "fit-cards");
    for (const job of notYet) ul.append(card(job));
    more.append(ul);
    parts.push(more);
  }
  result.replaceChildren(...parts);
  result.hidden = false;
}

form?.addEventListener("submit", (event) => {
  event.preventDefault();
  const answer = checkFit(readForm());
  if (!answer.ok) {
    error.textContent = answer.reason;
    error.hidden = false;
    return;
  }
  error.hidden = true;
  render(answer);
  result.focus();
});
