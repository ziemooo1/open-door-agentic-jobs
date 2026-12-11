// Registers Open Door's one site action with the agent runtime.
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>.
// The office details and the list of employers live in index.html; this action reads
// them from the page, so the assistant never answers from copied text.

/**
 * Describes the page's facts as an action the agents can call.
 */
class SiteActions {
  /**
   * Register every site action with the runtime.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(SiteActions.officeInfoAction());
  }

  /**
   * Describe the read action that returns the office details and the employers.
   *
   * :return: The action definition.
   */
  static officeInfoAction() {
    return {
      name: "get_office_info",
      description: "Read Open Door's office details (address, opening hours, phone, languages, what counsellors help with), today's date, and the employers whose assistants may be asked, with the link to each employer's site. Changes nothing. Call it before answering about the office, before pointing someone to a counsellor, and to give an employer's link.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: SiteActions.readOfficeInfo,
    };
  }

  /**
   * Read the facts from the page's own elements.
   *
   * :return: Plain JSON data.
   */
  static readOfficeInfo() {
    const text = (selector) => (document.querySelector(selector)?.textContent || "")
      .replace(/\s+/g, " ").trim();
    const partners = [...document.querySelectorAll("#partners .partner")].map((item) => {
      const link = item.querySelector("a[data-partner]");
      return {
        name: item.querySelector("h3")?.textContent.trim() || "",
        about: item.querySelector("p")?.textContent.replace(/\s+/g, " ").trim() || "",
        link: link ? link.href : "",
      };
    });
    const now = new Date();
    return {
      today: now.toISOString().slice(0, 10),
      weekday: now.toLocaleDateString("en-GB", { weekday: "long" }),
      office: text("#office-details"),
      counsellorsHelpWith: text("#office .office-grid > div:first-child p"),
      employers: partners,
    };
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
