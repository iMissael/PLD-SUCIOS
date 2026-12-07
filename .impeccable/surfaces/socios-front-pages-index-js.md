---
version: 1
slug: "socios-front-pages-index-js"
primary_target: "socios-front/pages/index.js"
related_targets: []
---

# Acreditados panel

Scope: `socios-front/pages/index.js` and the existing dashboard components.
Mode: Operate.
Audience: internal PLD staff.
Job: find an accredited customer by name, RFC, or public key, then inspect identity, risk, and related details.
Actions: search and filter the returned list, open a record, and use the existing create, edit, alert, and delete actions where currently available.
Content: records and statuses returned by the API; do not invent customer totals or risk assessments.
Constraints: preserve authentication, role-gated tabs, permissions, API contracts, and existing workflows. No backend changes.
Chosen direction: Administrative Register. Memorable moment: selecting a row opens its full record beside the still-visible index.
Unresolved: adapt the index/detail split for narrow viewports without hiding the active record or its actions.

## Direction contract

THESIS: Treat each accredited customer as a dependable indexed record; refuse the metric-first dashboard and keep the list central to the task.

OWN-WORLD: Deep green #123D3A anchors the navigation and headings; pale register green #E1E9D1 marks active navigation and selection; cool white #F7F8F3 is the reading surface; brick #B84D36 is reserved for meaningful warning or destructive actions. Public Sans carries compact, legible Spanish labels. Fine rules and aligned record fields evoke a maintained register, not a government seal.

STORY: PLD staff search by name, RFC, or public key, scan identity, activity, risk availability, and status, then open a record without losing their place. Existing edit, alert, delete, employee, and product actions remain available under current permissions.

FIRST VIEWPORT: Keep the authenticated navigation in a deep-green left rail. The workspace begins with a restrained breadcrumb and a strong “Acreditados” heading, then a single search/filter row and a full-width index. A selected record opens in a right-hand detail pane beside the table; on narrow screens it moves below the index. Place record actions in the detail pane.

FORM: Administrative Register, the #1 grounded direction surfaced as IMPECCABLE’S PICK; seed:56bc1e49596a4739.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
