# PC Console / Portal · Vue 3 Architecture — Generic Design Skill (English index)

> **This is the English entry point.** The full rule set is written in Chinese (the authors' working
> language); file names and the routing table below tell you exactly where to look.
> **Scope**: architecture design for **PC console / admin** and **PC portal** applications — Vue 3 +
> TypeScript, delivered as **one browser-side SPA** (including intranet static hosting). Portal-specific
> rules live in `references/portal-extension.md`. There is **no multi-platform / cross-platform layer**:
> no Electron, no Tauri, no mobile, no mini-program.

---

## 1. What this is

A rule set **plus an executable layer**. Not a blog post, not a prompt dump:

| Layer | Content | Loaded |
|-------|---------|--------|
| Metadata | `SKILL.md` frontmatter (`name`, `description`, `whenToUse`) | always |
| Instructions | `SKILL.md` body (≈4.6k tokens) | when the skill triggers |
| References | `references/*.md` (18 files, on demand) | when needed |
| Executables | `scripts/doctor.mjs` / `env/install.mjs` / `scaffold.mjs` / `conventions.mjs` | when you run them |
| Templates | `templates/` (79 plain-text files + manifest) — the scaffold's source of truth | when scaffolding / reviewing |
| Governance | `references/feedback-loop.md` + generated `scripts/gates/` | every bug fix |

## 2. Routing table — "I want to … → read this"

| I want to | Read |
|-----------|------|
| run the whole design end to end | `references/workflow.md` (12 steps) + `CHECKLIST.md` |
| pick dependencies / bootstrap a project / decide what to extract | `references/architecture.md` |
| work on colors, spacing, type, radius, z-index, density, dark mode | `references/tokens.md` |
| turn a design file into a page | `references/mapping.md` |
| build the app shell (sidebar, topbar, multi-tab, keep-alive) | `references/pc-shell.md` |
| write list pages, pagination, virtual scroll, export | `references/data-and-table.md` |
| write forms (validation, keyboard, idempotency, cascading) | `references/forms.md` |
| touch login, session, 401 refresh, dynamic routes, permissions | `references/auth-and-permission.md` |
| **deploy** (Nginx fallback, caching, sub-path, security headers) | `references/deploy.md` |
| hit performance limits (bundle, first paint, memory) | `references/performance.md` |
| set up gates, tests, visual baselines, self-proof | `references/testing.md` |
| debug or review | `references/pitfalls.md` (48 pitfalls, 8 root-cause families) |
| turn a fixed bug into a permanent guardrail | `references/feedback-loop.md` |
| copy working code | `references/templates.md` |
| monorepo / big screen / printing / i18n / OpenAPI types (incl. why no micro-frontend) | `references/advanced-design.md` |
| make a structural decision (or review one) | `references/decisions.md` (8 decision cards, ADR, S/M/L tiers, 12 anti-patterns) |
| observability / config / CI layering / health report / rule decay | `references/operations.md` |
| build a portal (public pages, CMS, service catalogue, global search) | `references/portal-extension.md` |
| **actually run things** | `RUNBOOK.md` + `scripts/` |
| drive it from a model **without** skill support | `PROMPT.md` (paste-in card) |
| a one-page summary | `CONDENSED.md` |
| prove "it is better with the skill" | `evals/README.md` + `evals/cases.json` + `evals/score.mjs` |

## 3. The three iron rules (short version)

1. **Read before you write.** The authority is the *annotated design values* and the *design tokens*,
   not a colour-picked screenshot and not memory. If the design file is missing, say so and stop.
2. **Minimal sufficient context.** One layer at a time; ask for the dependency list instead of assuming it.
3. **No delivery on assumptions.** If a pattern isn't covered by the rules, declare it a blind spot.

## 4. The 20 hard rules (one-liners)

PC console only (≥1024 usable) · IDs are `String` · all HTTP via the unified client (failures become
values) · tokens instead of literals · `<script setup lang="ts">` and page `defineOptions name` · form state
stays out of stores · list pages have all four states and bounded pagination · filters/paging live in the
URL · two permission gates (route + action, backend must re-check) · re-resolve after registering dynamic
routes · `try_files` for history routing and `base` matching the Nginx `location` · bounded keep-alive with
LRU · release listeners, timers and cancellations in both `onDeactivated` and `onBeforeUnmount` · no
unsanitized `v-html`, no tokens in localStorage/URL · no `any`, no `@ts-ignore` · money in integer cents,
dates via dayjs/Intl · idempotent submits · keyboard reachable (focus ring, focus trap, Esc, focus return) ·
performance budget enforced by a gate, not by hope · waivers carry an expiry, and never edit a check to
make it pass.

## 4.5 Tech stack baseline (non-negotiable)

Vue **3.4+** (`<script setup lang="ts">` + strict TS) · vue-router **4** · Pinia **≥2** · Vite **6** ·
Element Plus **2** · TypeScript **5**.
Forbidden: Vue 2 idioms (`new Vue()`, `$set`, `$delete`, `beforeDestroy`, `destroyed`, `$scopedSlots`,
`$listeners`), `vue-template-compiler`, `element-ui`, Vue CLI (`vue-cli-service`), Vuex 3.
Machine-checked by `check_stack.mjs` (C1–C6): a Vue 2 dependency or a Vue 2 idiom turns the gate red.

**Theme**: the default palette is **navy (education / government; the common console/portal baseline)**.
A **red / gold on warm white** preset exists for festive / cultural scenarios
(`templates/src/theme/theme-red-gold.css`) but is **not enabled by default**; the preset only overrides
L1/L2, so page code stays untouched. Change the theme by editing L1 values only.
Migrating an existing Vue 2 project? Upgrade first (compat build → `<script setup>` → Vite → Element Plus),
get `check_stack` green, then apply the rest of this skill.

## 5. Environment & deployment red lines (one line each)

- **Kernel floor** — Chromium 100+ / Firefox ESR 115+ / Safari 15.4+; Vue 3 does not support IE11;
  verify "dual-core" domestic browsers on a real machine (compatibility mode drops to an old kernel).
- **Routing** — history mode needs `try_files $uri $uri/ /index.html`; without it, refreshing any deep
  link is a 404.
- **Caching** — `index.html` must be `no-store`; hashed assets must be `immutable` and cached for a year.
- **Sub-path** — `base` is written in exactly one place and must equal the Nginx `location`.
- **Release** — keep the previous generation of artifacts; a missing old chunk is the number-one cause of
  white screens; dynamic-import failures must show a prompt, not a blank page.
- **Same origin** — reverse-proxy `/api` on the same host; never hard-code a backend domain in the bundle.
- **Security headers** — CSP, `X-Frame-Options`, `nosniff`, `Referrer-Policy`; never put secrets in
  `VITE_`-prefixed variables (they are compiled into the bundle).

## 6. Executables (all Node-stdlib only, no `npm install`)

```bash
node <skill-dir>/scripts/doctor.mjs                  # required / recommended / optional, honestly triaged
node <skill-dir>/scripts/env/install.mjs --apply      # plan by default; --apply runs mode=auto only
node <skill-dir>/scripts/scaffold.mjs --dir . --name my_console --dry
node <skill-dir>/scripts/new-feature.mjs --dir . --name billing --title "Billing"   # one standard feature folder
node <project>/scripts/gates/check_all.mjs            # typecheck → lint → unit → build → size → 10 gates (by tier) → self-proof
node <project>/scripts/gates/report.mjs               # architecture health report (monthly trend)
node verify.mjs                                       # package self-check (incl. template/manifest reconciliation)
```

**Honest boundary**: GUI installers (Docker Desktop), licenses, accounts, certificates and domains
**cannot** be automated — the tooling prints the exact command and **stops**. Deployment itself
(Nginx, containers, CDN, rollback) is executed by ops or the release pipeline, not by these scripts.
The scaffold does **not** install dependencies and does **not** write a lockfile (a hand-written lockfile
is a fake lock).

## 7. How to install

```bash
cp -r <this-package> <your-project>/.agents/skills/pc-vue-architecture
# restart the session; the skill name should appear in the available-skills list.
# If it does not appear, run `node verify.mjs` — the frontmatter is almost certainly invalid.
```

No skill support? Paste `PROMPT.md` into your model's system prompt and attach `CONDENSED.md`.

## 8. Versioning & license

- Version lives in `SKILL.md` frontmatter and the `VERSION` file (checked for consistency by `verify.mjs`).
- Release notes belong in `CHANGELOG.md` — **never** in the frontmatter (a bad YAML escape makes the whole
  skill disappear silently).
- License: MIT (see `LICENSE`). Replace the copyright line when redistributing under your organization's terms.
