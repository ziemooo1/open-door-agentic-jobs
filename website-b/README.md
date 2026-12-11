# Website B: Open Door Job Counselling (demo)

A made-up job counselling service. Its assistant answers in the visitor's language and,
after the visitor agrees, asks Muster Personal's assistant which jobs fit an anonymous
profile.

- `open_door.hocon`: the network source. `open_door_assistant` (front) calls the
  internal `profile_builder` and the partner network `…/muster_personal`.
- `site-actions.js`: `get_office_info`, read from the page's own office and employer
  sections.
- `site.js`: mounts the runtime and fills the chat box from the example buttons.
- The partner URL, `allowed_peers` and the employer link are set by
  `node tools/configure.mjs local|production` from the project root. Do not edit them by
  hand.
