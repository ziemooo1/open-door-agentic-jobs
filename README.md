# Open Door: two agentic websites that help job seekers, without sharing who they are

Built for the **Open Agentic Web Challenge**. Both sites are demos: the counselling
service, the staffing agency and all jobs are made up.

| Site | Live | What it is |
| --- | --- | --- |
| **Open Door Job Counselling** | https://opendoor.talara-studios.de | A counselling service for people new to Germany. Its assistant talks to job seekers in their own language. |
| **Muster Personal** | https://muster-personal.talara-studios.de | A staffing agency's careers site with 18 jobs, a fit check, and an assistant other sites may ask. |

## The problem

People who arrive in Germany often have the skills for open jobs (a forklift licence,
years in a warehouse, an electrician's training) but cannot read German job ads, do not
know which requirements are hard and which are negotiable, and are reluctant to hand
their name and phone number to every agency just to find out whether they fit.
Counsellors spend their time reading job boards for them.

## What we built

1. A visitor on **Open Door** writes, in Ukrainian, Arabic, Turkish or any language,
   what they can do.
2. Open Door's internal **profile_builder** agent turns that into one short, anonymous
   English profile: German level, licences, training, experience, shifts, hours, towns.
   Names, contact details, nationality, residence status and the like are dropped.
3. A consent card shows the visitor exactly what will be sent. Only after they agree does
   Open Door's assistant load **Muster Personal's** published agent network from its own
   origin and ask it.
4. Muster Personal's agent runs its **fit check**, a deterministic site action that
   compares the profile with what each job really requires, and returns, per job:
   *fits*, *fits with something to talk about*, or *does not fit yet*, with the reasons,
   what is missing, the next step and the job page link.
5. Open Door explains the answer in the visitor's language. The visitor applies on the
   employer's own page, with their own details, when they are ready.

The same fit check is a plain form on Muster Personal's home page, for people who come
directly.

## Why it holds up

- **Grounded:** verdicts come from a site action over the employer's own job data
  (`website-a/js/jobs.js`), never from the model's guesswork. 15 tests cover it.
- **Private by design:** the partner request never contains personal data, the
  employer's bridge shares read-only actions only, with one named caller origin, and
  the site-funded proxy keeps no message text.
- **Free for visitors:** the hosted sites pay for the chat (Claude Haiku 5.5 through a
  small proxy with hard limits), so anyone, the jury included, can try it without a key.
- **Honest limits:** both assistants say what they cannot do (residence permits, legal
  advice, sending applications) and point to a person instead.

## How it maps to the specification (MVP profile 0.3)

| Requirement | Where |
| --- | --- |
| Public agent network JSON and manifest | `website-*/agent-manifest.json`, `website-a/muster_personal.network.json`, `website-b/open_door.network.json` |
| Browser runtime, chat UI, BYOK settings | `website-*/runtime/` (unchanged from the organiser's skill), mounted by `site.js` |
| Default inference paid by the site (`publisher_funded`) | `llm_router` in both manifests, `deploy/proxy/` (OpenAI-format bridge to Claude, limits per visitor and per day) |
| Two agents with an internal call | Open Door: `open_door_assistant` → `profile_builder` |
| Grounded capability (site action) | Muster Personal: `check_fit`, `search_jobs`, `get_job_board`, `show_jobs`; Open Door: `get_office_info` |
| Named network from a second origin, after approval | Open Door → `https://muster-personal.talara-studios.de/muster_personal`, consent card, `allowed_peers` |
| Partner sees only shared actions | `website-a/bridge/bridge-actions.js` (`availability: "bridge"`, `callerOrigins`) |
| CORS on public files, CSP on the sandbox worker | `website-*/_headers`, `deploy/nginx/*.conf` |

## Data and keys

- Each assistant runs in the visitor's browser. On the hosted sites it sends the
  visitor's messages, and the page data it reads to answer them, to the site's proxy
  (`/llm/v1`), which adds the site's Claude key on the server and logs one line per
  request without message text. Limits: only `claude-haiku-5-5`, 1200 output tokens,
  60 requests per visitor and 1500 in total per day.
- A visitor can add their own key in "AI model settings" instead (Otari or OpenRouter).
  Their key is then kept in that site's own browser storage and is never sent to the proxy.
- Locally, on `localhost` and `127.0.0.1`, the runtime also copies saved setups, keys
  included, into a cookie for any port on that host. That is why the two sites run on
  different host names. Use a key with a low spending limit, and afterwards select
  **Delete setup** under **Advanced settings (optional)** and close the tab.
- The fit check form on Muster Personal's home page runs in the browser and sends
  nothing.

## Linked site

- Open Door's assistant calls the network
  `https://muster-personal.talara-studios.de/muster_personal` (locally
  `http://127.0.0.1:8090/muster_personal`, served by `npm run serve:a` on a different
  host name than Open Door, see above).
- Before the call, a consent card shows the partner's name and the first 140 characters
  of the request. **Always allow** skips the card for every partner on that host until
  the page is reloaded.
- The request is the anonymous profile from `profile_builder`. Both agents are told never
  to put names, contact details, nationality or residence status in it; the runtime
  does not filter it, so the visitor checks it on the card.
- Muster Personal's network then runs in the visitor's browser, on Open Door's model and
  router (the site-funded proxy, or the visitor's own key), with
  only the three read actions its bridge shares with Open Door's origin: `check_fit`,
  `search_jobs`, `get_job_board`. A call costs more than the card's token estimate.
- Nothing is written at the partner. To apply, the visitor opens the job page link and
  types their details there.

## Run it locally

Node 20 or later. The organiser's skill repository must be cloned next to the code:

```bash
git clone https://github.com/cognizant-ai-labs/agentic-web vendor-agentic-web
npm run configure:local
npm test
npm run serve:a     # http://127.0.0.1:8090
npm run serve:b     # http://localhost:8091 (second terminal)
npm run check:partner:local
```

Open http://localhost:8091, connect an AI provider in "AI model settings", and click one
of the example messages.

`npm run configure:production` switches both sites to the hosted subdomains and
rebuilds; `deploy/deploy.sh` copies them to the server.

## Files

| Path | What |
| --- | --- |
| `website-a/data/jobs.js` | Single source of the company, the 18 jobs and their fit requirements |
| `website-a/js/jobs.js` | Search and fit check logic, shared by the page, the assistant and the bridge |
| `website-a/js/fit.js`, `js/fit-schema.js` | Fit check form; input schema the agents see |
| `website-a/site-actions.js`, `bridge/bridge-actions.js` | Actions for the site's own assistant, and the read-only ones shared with Open Door |
| `website-a/muster_personal.hocon` | Muster Personal's agent network (source) |
| `website-b/open_door.hocon` | Open Door's agent network (source) |
| `website-b/site-actions.js` | Open Door's office information action |
| `tools/build-site.mjs` | Generates Muster Personal's pages, `jobs.json`, `llms.txt` and sitemap |
| `tools/configure.mjs` | Points both sites at each other, local or hosted, and rebuilds |
| `tests/` | Fit check and network structure tests (`npm test`) |
| `deploy/` | nginx configuration and deploy script for the subdomains |

The runtime in `website-*/runtime/` is the organiser's, under its Apache 2.0 licence
(`runtime/LICENSE.txt`).
