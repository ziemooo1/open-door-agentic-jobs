# Devpost text (English)

## Name
Open Door: agents that find work for newcomers, without sharing who they are

## Tagline (one line)
A counselling site's agent asks an employer's agent which jobs fit a newcomer, in their language, with their consent, and without their name.

## Links
- Open Door (counselling site): https://opendoor.talara-studios.de
- Muster Personal (staffing agency site): https://muster-personal.talara-studios.de
- Network URLs: https://opendoor.talara-studios.de/open_door and https://muster-personal.talara-studios.de/muster_personal
- Code: https://github.com/ziemooo1/open-door-agentic-jobs

## Inspiration
Germany has hundreds of thousands of open jobs in warehousing, production and the trades, and many newcomers who could do them. Between them sit German-only job ads, unclear requirements ("is B1 German a must, or a wish?") and the fear of handing your name and number to every agency just to ask whether you qualify. Counsellors at migrant job services spend hours reading job boards for their clients. We wanted the web itself to do that reading, safely.

## What it does
Two independent websites, each with its own published agent network:

- **Open Door**, a (demo) job counselling service. A visitor writes, in Ukrainian, Arabic, Turkish or any language, what they can do. An internal agent, `profile_builder`, turns it into a short anonymous profile: German level, licences, training, experience, shifts, hours, towns. Names, contact details, nationality and residence status are dropped.
- A consent card shows exactly what will be sent. Only after the visitor agrees does Open Door load **Muster Personal's** network from its own origin and ask it.
- **Muster Personal**, a (demo) staffing agency with 18 jobs, answers with its **fit check**: a deterministic site action that compares the profile with each job's real requirements and returns *fits*, *fits with something to talk about*, or *does not fit yet*, with reasons, what is missing, the next step and the job link.
- Open Door explains the result in the visitor's language. The visitor applies on the employer's own page, with their own details, when ready.

The same fit check is a plain form on Muster Personal's home page for people who come directly.

## How we built it
- Static sites, the organiser's browser runtime unchanged, agent networks written in HOCON and built with the agentify-website skill (MVP profile 0.3).
- Muster Personal: one agent with four site actions (`get_job_board`, `search_jobs`, `show_jobs`, `check_fit`). A bridge shares only the three read actions, and only with Open Door's origin.
- Open Door: two agents (`open_door_assistant` → `profile_builder`), one site action (`get_office_info`), one partner network.
- Free to try: the sites pay for the chat (Claude Haiku 5.5 through a small proxy with per-visitor and daily limits, `publisher_funded` in the manifest); visitors can still bring their own key (Otari or OpenRouter). Hosted on nginx with CORS on the public agent files and a strict CSP on the sandbox worker.
- 15 Node tests for the fit check and for how both networks fit together.

## Challenges
- Keeping verdicts trustworthy: we moved the judgement out of the model into a tested function over the employer's own data, so the agent reports facts instead of guessing.
- Privacy across sites: the partner request is the only thing that crosses, so we made it short, anonymous and visible on the consent card before it is sent.
- Saying no well: both assistants refuse residence-permit and legal questions and point to a human counsellor with real opening hours.

## What we learned
Agent-to-agent calls are most useful where two organisations already want to cooperate but cannot share data. The open agentic web makes that cooperation a published URL instead of an integration project.

## What's next
More employers publishing a fit check with the same schema, so one counselling site can ask many; a shared vocabulary for licences and German levels; and pilots with real migrant job services.

## Built with
JavaScript, HTML, CSS, HOCON, Python, nginx, Open Agentic Web runtime, Claude Haiku 5.5 (Anthropic API), Otari, OpenRouter
