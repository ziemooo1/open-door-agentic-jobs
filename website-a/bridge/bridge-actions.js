// The actions this site shares with other agent sites, through its action bridge.
// The build names this file in bridge/agent-manifest.json. When another site's assistant
// (such as Website B, the applicant assistant) calls this site, the bridge loads this
// module in a hidden frame on this site's origin, which has no page. So it imports only
// the pure logic in js/jobs.js, never js/board.js.
import {
  checkFit, companyFacts, findJobs, CATEGORIES, HOURS, LOCATIONS, SHIFTS,
} from "../js/jobs.js";
import { FIT_SCHEMA } from "../js/fit-schema.js";

/**
 * Shares this site's public reads with the partner sites that call its network.
 * All three reads return only what the public pages and jobs.json already show, or what
 * the fit check on the home page computes from them.
 */
class BridgeActions {
  /**
   * The sites allowed to call these reads, as exact origins with the port.
   * Local check: Website B on http://localhost:8091. Replace with B's real https origin
   * before hosting. Use ["*"] only once the owner has confirmed it for a read.
   */
  static CALLERS = [
    "https://opendoor.talara-studios.de",
  ];

  /**
   * The folder of the site, for absolute links to job pages.
   */
  static SITE = new URL("../", import.meta.url).href;

  /**
   * Register the shared reads. No write is shared: applying stays on this site.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register({
      name: "get_job_board",
      description: "Read the company facts: branches, phone, email, opening hours, benefits, how applying works and the allowed filter values, with today's date. Changes nothing. Call it before answering about the company.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.CALLERS,
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: BridgeActions.readState,
    });
    actions.register({
      name: "search_jobs",
      description: "Search the open jobs by free text, location, category, shift and hours; leave a filter out for \"all\". Returns the matching jobs, newest first, each with pay, shift, hours, start and the link to its job page, or ok false with a reason. Changes nothing. Call it before answering any question about jobs.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.CALLERS,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          q: { type: "string", maxLength: 80, description: "Free text, such as a job title or a skill. English words work best." },
          location: { type: "string", enum: Object.keys(LOCATIONS), description: "Place of work." },
          category: { type: "string", enum: Object.keys(CATEGORIES), description: "Job category." },
          shift: { type: "string", enum: Object.keys(SHIFTS), description: "Shift pattern." },
          hours: { type: "string", enum: Object.keys(HOURS), description: "Full-time or part-time." },
        },
      },
      execute: BridgeActions.searchJobs,
    });
    actions.register({
      name: "check_fit",
      description: "Check which open jobs fit what a job seeker brings: German level, licences, vocational training, experience, shifts, hours and places. Takes no names or contact details. Returns every open job, best first, with a verdict (fits, fits-with-gaps, not-yet), the reasons, what is missing, the next step and the link to the job page. Changes nothing. Call it whenever a request describes someone's skills.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.CALLERS,
      inputSchema: FIT_SCHEMA,
      execute: BridgeActions.checkFit,
    });
  }

  /**
   * Run the site's own fit check and add the full link of each job page.
   *
   * :param args: The validated, anonymous profile.
   * :return: The verdicts, or {ok: false, reason, field}.
   */
  static checkFit(args) {
    const answer = checkFit(args);
    if (!answer.ok) return answer;
    return {
      ...answer,
      results: answer.results.map((job) => ({ ...job, url: new URL(job.path, BridgeActions.SITE).href })),
    };
  }

  /**
   * Return the company facts. There is no page here, so no page state.
   *
   * :return: Plain JSON data.
   */
  static readState() {
    return { company: companyFacts(), page: null, site: BridgeActions.SITE };
  }

  /**
   * Search with the site's own function and add the full link of each job page.
   *
   * :param args: The validated filters.
   * :return: The matches, or {ok: false, reason, field}.
   */
  static searchJobs(args) {
    const found = findJobs(args);
    if (!found.ok) return found;
    return {
      ...found,
      results: found.results.map((job) => ({ ...job, url: new URL(job.path, BridgeActions.SITE).href })),
    };
  }
}

// The bridge calls the module's registerActions export.
export const registerActions = BridgeActions.registerActions;
