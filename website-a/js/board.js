// Home page: filter the job list.
// The page is already complete in the HTML; this script only shows and hides cards.
// App.page is the page object that the agent will use later too.

import {
  FILTER_KEYS, normalizeFilters, searchJobs, jobSummary, todayIso, findJobs,
} from "./jobs.js";

const EMPTY = { q: "", location: "", category: "", shift: "", hours: "" };

class JobBoard {
  constructor(doc) {
    this.doc = doc;
    this.form = doc.getElementById("job-filter");
    this.count = doc.getElementById("result-count");
    this.empty = doc.getElementById("no-results");
    this.reset = doc.getElementById("filter-reset");
    this.cards = new Map(
      [...doc.querySelectorAll("#job-list [data-job-id]")].map((el) => [el.dataset.jobId, el]),
    );
    this.filters = { ...EMPTY };
    this.results = searchJobs(this.filters);
  }

  // Reads the current state, changes nothing.
  getState() {
    return {
      today: todayIso(),
      filters: { ...this.filters },
      total: this.results.length,
      results: this.results.map(jobSummary),
    };
  }

  // Searches jobs without changing the list on the page.
  findJobs(raw) {
    return findJobs(raw);
  }

  // Sets the filters, shows the matching jobs and writes them to the address bar.
  applyFilters(raw) {
    const checked = normalizeFilters(raw);
    if (!checked.ok) return checked;
    this.filters = checked.filters;
    this.results = searchJobs(this.filters);
    this.render();
    this.syncForm();
    this.syncUrl();
    return { ok: true, ...this.getState() };
  }

  isFiltered() {
    return FILTER_KEYS.some((key) => this.filters[key]);
  }

  render() {
    const visible = new Set(this.results.map((job) => job.id));
    for (const [id, card] of this.cards) card.hidden = !visible.has(id);
    const n = this.results.length;
    const noun = n === 1 ? "job" : "jobs";
    this.count.textContent = this.isFiltered()
      ? `${n} matching ${noun}`
      : `${n} open ${noun}`;
    this.empty.hidden = n > 0;
    if (this.reset) this.reset.hidden = !this.isFiltered();
  }

  syncForm() {
    if (!this.form) return;
    for (const key of FILTER_KEYS) {
      const field = this.doc.querySelector(`[name="${key}"]`);
      if (field && field.value !== this.filters[key]) field.value = this.filters[key];
    }
  }

  syncUrl() {
    const params = new URLSearchParams();
    for (const key of FILTER_KEYS) if (this.filters[key]) params.set(key, this.filters[key]);
    const query = params.toString();
    const url = `${location.pathname}${query ? `?${query}` : ""}${location.hash}`;
    history.replaceState(null, "", url);
  }

  readForm() {
    const values = {};
    for (const key of FILTER_KEYS) {
      const field = this.doc.querySelector(`[name="${key}"]`);
      values[key] = field ? field.value : "";
    }
    return values;
  }
}

const board = new JobBoard(document);
export const App = { page: board };

// Take filters from the address bar (e.g. ?location=fuerth). Ignore invalid values.
const fromUrl = {};
for (const key of FILTER_KEYS) {
  const value = new URLSearchParams(location.search).get(key);
  if (value) fromUrl[key] = value;
}
if (Object.keys(fromUrl).length) {
  const result = board.applyFilters(fromUrl);
  if (!result.ok) board.applyFilters({});
}

board.form?.addEventListener("submit", (event) => {
  event.preventDefault();
  board.applyFilters(board.readForm());
  document.getElementById("jobs")?.scrollIntoView({ behavior: "smooth", block: "start" });
});

for (const key of ["location", "category", "shift", "hours"]) {
  document.querySelector(`[name="${key}"]`)?.addEventListener("change", () => {
    board.applyFilters(board.readForm());
  });
}

board.reset?.addEventListener("click", (event) => {
  event.preventDefault();
  board.applyFilters({});
});

