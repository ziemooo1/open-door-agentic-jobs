// Job page: application form (demo, sends nothing).
// App.page is the page object that the agent will use later too.

import { JOBS, jobSummary, checkApplication, todayIso } from "./jobs.js";

class JobPage {
  constructor(doc) {
    this.doc = doc;
    this.jobId = doc.querySelector("[data-job-id]")?.dataset.jobId;
    this.form = doc.getElementById("application-form");
    this.error = doc.getElementById("application-error");
    this.result = doc.getElementById("application-result");
    this.latest = null; // latest application from this tab
  }

  job() {
    return JOBS.find((job) => job.id === this.jobId);
  }

  // Reads the job and the latest application, changes nothing.
  getState() {
    const job = this.job();
    return {
      today: todayIso(),
      job: job ? {
        ...jobSummary(job),
        tasks: job.tasks,
        requirements: job.requirements,
        perks: job.perks,
        validThrough: job.validThrough,
      } : null,
      latestApplication: this.latest ? { ...this.latest } : null,
    };
  }

  // Checks an application, changes nothing.
  checkApplication(details) {
    return checkApplication({ ...details, jobId: this.jobId });
  }

  // Accepts the application (demo: only in this tab's memory).
  submitApplication(details) {
    const checked = this.checkApplication(details);
    if (!checked.ok) {
      this.showError(checked.reason);
      return checked;
    }
    const a = checked.application;
    const receipt = {
      ok: true,
      reference: `A-${Date.now().toString().slice(-6)}`,
      job: `${checked.job.title}, ${checked.job.location}`,
      jobId: a.jobId,
      name: `${a.firstName} ${a.lastName}`,
      contactDetails: [a.phone, a.email].filter(Boolean).join(", "),
      availableFrom: a.availableFrom || null,
      source: a.source,
      contactPerson: checked.job.contact,
      note: "Demo: the application was not sent and is gone when you reload the page.",
    };
    this.latest = receipt;
    this.showError("");
    this.renderResult();
    return receipt;
  }

  showError(text) {
    if (!this.error) return;
    this.error.textContent = text;
    this.error.hidden = !text;
  }

  renderResult() {
    const r = this.latest;
    if (!r || !this.result) return;
    const make = (tag, text, className) => {
      const el = this.doc.createElement(tag);
      if (text) el.textContent = text;
      if (className) el.className = className;
      return el;
    };
    const list = make("dl", "", "receipt");
    for (const [label, value] of [
      ["Job", `${r.job} (no. ${r.jobId})`],
      ["Name", r.name],
      ["Contact", r.contactDetails],
      ["Available from", r.availableFrom || "not given"],
      ["Reference", r.reference],
    ]) {
      const row = make("div");
      row.append(make("dt", label), make("dd", value));
      list.append(row);
    }
    this.result.replaceChildren(
      make("h3", "Thank you, we have received your application."),
      make("p", `${r.contactPerson} will get back to you within two working days.`),
      list,
      make("p", r.note, "muted"),
    );
    this.result.hidden = false;
    if (this.form) this.form.hidden = true;
  }

  readForm() {
    const data = new FormData(this.form);
    return {
      firstName: data.get("firstName") ?? "",
      lastName: data.get("lastName") ?? "",
      email: data.get("email") ?? "",
      phone: data.get("phone") ?? "",
      availableFrom: data.get("availableFrom") ?? "",
      message: data.get("message") ?? "",
      source: data.get("source") ?? "website",
      privacy: data.get("privacy") === "yes",
    };
  }
}

const page = new JobPage(document);
export const App = { page };

// Take the source from the address, e.g. ?source=ai-assistant
const source = new URLSearchParams(location.search).get("source");
if (source && /^[a-z0-9-]{1,40}$/.test(source) && page.form) {
  page.form.elements.source.value = source;
}

page.form?.addEventListener("submit", (event) => {
  event.preventDefault();
  for (const el of page.form.elements) el.removeAttribute?.("aria-invalid");
  const result = page.submitApplication(page.readForm());
  if (!result.ok) {
    const field = page.form.elements[result.field];
    if (field && field.focus) {
      field.setAttribute("aria-invalid", "true");
      field.focus();
    }
    return;
  }
  page.result?.focus();
});
