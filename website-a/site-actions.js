// Registers the home page's operations with the agent runtime.
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>.
// The business rules stay in js/jobs.js and js/board.js; this file only wraps them.
// Import the page script by the same URL index.html uses, so both share one page object.
import { App } from "./js/board.js";
import { checkFit, companyFacts, CATEGORIES, HOURS, LOCATIONS, SHIFTS } from "./js/jobs.js";
import { FIT_SCHEMA } from "./js/fit-schema.js";

/**
 * Describes the job board's operations as actions the agents can call.
 */
class SiteActions {
  /**
   * The filter arguments shared by the search and the page filter. Every field is
   * optional; a missing field means "all".
   */
  static FILTER_SCHEMA = {
    type: "object",
    additionalProperties: false,
    properties: {
      q: {
        type: "string",
        maxLength: 80,
        description: "Free text from the visitor, such as a job title or a skill. English words work best.",
      },
      location: {
        type: "string",
        enum: Object.keys(LOCATIONS),
        description: "Place of work, if the visitor named one.",
      },
      category: {
        type: "string",
        enum: Object.keys(CATEGORIES),
        description: "Job category, if the visitor named one.",
      },
      shift: {
        type: "string",
        enum: Object.keys(SHIFTS),
        description: "Shift pattern, if the visitor named one.",
      },
      hours: {
        type: "string",
        enum: Object.keys(HOURS),
        description: "Full-time or part-time, if the visitor named one.",
      },
    },
  };

  /**
   * Register every site action with the runtime.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(SiteActions.readStateAction());
    actions.register(SiteActions.searchJobsAction());
    actions.register(SiteActions.showJobsAction());
    actions.register(SiteActions.checkFitAction());
  }

  /**
   * Describe the read action that checks an anonymous profile against every open job.
   *
   * :return: The action definition.
   */
  static checkFitAction() {
    return {
      name: "check_fit",
      description: "Check which open jobs fit what a job seeker brings: German level, licences, vocational training, experience, shifts, hours and places. Takes no names or contact details. Returns every open job, best first, with a verdict (fits, fits-with-gaps, not-yet), the reasons, what is missing and the next step. Changes nothing. Call it whenever someone describes their skills or asks whether they could do a job.",
      effect: "read",
      inputSchema: FIT_SCHEMA,
      execute: SiteActions.checkFit,
    };
  }

  /**
   * Run the site's own fit check.
   *
   * :param args: The validated, anonymous profile.
   * :return: The verdicts, or {ok: false, reason, field}.
   */
  static checkFit(args) {
    return checkFit(args);
  }

  /**
   * Describe the read action that returns the company facts and the list on the page.
   *
   * :return: The action definition.
   */
  static readStateAction() {
    return {
      name: "get_job_board",
      description: "Read the company facts (branches, phone, email, opening hours, benefits, how applying works, allowed filter values), today's date, and the filters and jobs the page shows right now. Changes nothing. Call it before answering about the company or about what is on the page.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: SiteActions.readState,
    };
  }

  /**
   * Return the company facts and a fresh copy of the page state.
   *
   * :return: Plain JSON data.
   */
  static readState() {
    return { company: companyFacts(), page: App.page.getState() };
  }

  /**
   * Describe the read action that searches the open jobs.
   *
   * :return: The action definition.
   */
  static searchJobsAction() {
    return {
      name: "search_jobs",
      description: "Search the open jobs by free text, location, category, shift and hours; leave a filter out for \"all\". Returns the matching jobs, newest first, each with pay, shift, hours, start and the path of its job page, or ok false with a reason. Changes nothing on the page. Call it before answering any question about jobs.",
      effect: "read",
      inputSchema: SiteActions.FILTER_SCHEMA,
      execute: SiteActions.searchJobs,
    };
  }

  /**
   * Search through the site's own function, without changing the page.
   *
   * :param args: The validated filters.
   * :return: The matches, or {ok: false, reason, field}.
   */
  static searchJobs(args) {
    return App.page.findJobs(args);
  }

  /**
   * Describe the write action that filters the visible job list.
   *
   * :return: The action definition.
   */
  static showJobsAction() {
    return {
      name: "show_jobs",
      description: "Set the page's filters so the visible job list shows the matching jobs; an empty call clears all filters. The visitor can undo it with \"Clear filters\". Call it only when the visitor asks to see jobs on the page. Returns the new page state, or ok false with a reason.",
      effect: "write",
      inputSchema: SiteActions.FILTER_SCHEMA,
      execute: SiteActions.showJobs,
    };
  }

  /**
   * Filter the visible list through the same function the page's own form uses.
   *
   * :param args: The validated filters.
   * :return: The new page state, or {ok: false, reason, field}.
   */
  static showJobs(args) {
    return App.page.applyFilters(args);
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
