# ClearNotes — Atlassian Marketplace Listing

## Basic Metadata
- **App Name:** ClearNotes — Automated Release Notes & Changelog Generator
- **Forge App ID:** `ari:cloud:ecosystem::app/00000000-0000-0000-0000-000000000000` *(placeholder — replaced automatically upon `forge register`)*
- **Vendor Name:** Pedro Carvalho (Day in Portugal)
- **Host Product:** Jira Cloud (Jira Software & Jira Work Management)
- **Architecture:** 100% Atlassian Forge (`nodejs24.x` + Forge Storage, native UI Kit, **Runs on Atlassian** eligible, zero external egress)
- **License:** Commercial + Bonterms Standard EULA
- **Categories:** Project Management, Reporting, Release Management, Documentation
- **Support Email:** `dayinportugal@gmail.com` (written-only support)

## Public URLs (GitHub Pages on `dayinportugal-coder/clearnotes-jira`)
- **Landing / Vendor URL:** `https://dayinportugal-coder.github.io/clearnotes-jira/`
- **Interactive Live Demo:** `https://dayinportugal-coder.github.io/clearnotes-jira/demo.html`
- **Documentation:** `https://dayinportugal-coder.github.io/clearnotes-jira/docs.html`
- **Privacy Policy:** `https://dayinportugal-coder.github.io/clearnotes-jira/privacy.html`
- **Terms of Service:** `https://dayinportugal-coder.github.io/clearnotes-jira/terms.html`
- **Security & Data Residency:** `https://dayinportugal-coder.github.io/clearnotes-jira/security.html`
- **Support:** `https://dayinportugal-coder.github.io/clearnotes-jira/support.html`
- **Issue Tracker:** `https://github.com/dayinportugal-coder/clearnotes-jira/issues`

---

## Marketplace Copy (Validated Character Limits)

### Tagline (101 / 130 chars)
Automated Release Notes & Changelogs for Jira Cloud in Markdown, HTML, Slack & Confluence — 0 egress.

### Summary (235 / 250 chars)
Turn Jira Cloud Fix Versions and Sprints into polished release notes in seconds. Auto-categorize features, fixes, and breaking changes, polish customer-facing copy per issue, and export to Markdown, HTML, Slack, or Confluence — 100% Forge.

### More Details (878 / 250–1000 chars)
ClearNotes eliminates manual copy-pasting on release day so product and engineering teams ship clear, consistent changelogs straight from Jira Cloud.

Why teams choose ClearNotes:
- Automatic categorization: Groups Jira issues into Breaking Changes, New Features, Improvements, and Bug Fixes using native issue types and labels (`breaking-change`, `internal`, `no-release-notes`).
- Customer-Facing vs. Internal mode: Hide internal keys, assignees, and story points for external changelogs, or include full technical context and PR notes for engineering digests.
- Native Issue Panel overrides: Rewrite technical ticket titles into customer-ready summaries, recategorize, or exclude chores without touching the original Jira issue.
- 4 ready-to-paste export formats: Markdown (`.md`), XSS-safe Customer HTML (`.html`), Slack mrkdwn, and Confluence Storage XHTML.
- Reusable templates: Persist headers, intros, footers, date formats, and category/component grouping in Forge Storage.
- 100% Runs on Atlassian: Read-only Jira scope (`read:jira-work`) + `storage:app`, zero external servers.

### Search Keywords
`release notes`, `changelog`, `jira release notes`, `fix version`, `sprint summary`, `markdown export`, `confluence release notes`, `slack changelog`, `product updates`, `forge app`

---

## Marketplace Highlights

### Highlight 1
- **Title:** Instant Release Builder & Markdown Export
- **Body (166 / 220 chars):** Select any Fix Version or Sprint, filter by category, review your customer-ready coverage score, and copy or download clean Markdown (`.md`) directly inside Jira.
- **Image:** `assets/screenshots/01-release-builder-markdown.png` (1280×800)

### Highlight 2
- **Title:** XSS-Safe Customer-Facing HTML Preview
- **Body (162 / 220 chars):** Switch to Customer-Facing mode to strip internal keys and assignees, preview styled semantic HTML live, and download a ready-to-publish `.html` release bulletin.
- **Image:** `assets/screenshots/02-customer-html-preview.png` (1280×800)

### Highlight 3
- **Title:** Per-Issue Overrides & Smart Exclusions
- **Body (171 / 220 chars):** Polish technical Jira summaries into customer-friendly copy right from the Project Page or native Issue Panel, and exclude internal chores with a single checkbox click.
- **Image:** `assets/screenshots/03-issue-overrides-exclusions.png` (1280×800)

### Additional Screenshot
- **Reusable Templates & Slack / Confluence Export:** `assets/screenshots/04-templates-slack-export.png` (1280×800)

### App Icon
- **SVG:** `assets/icon.svg`
- **PNG (512×512):** `assets/icon-512.png`
- **PNG (144×144):** `assets/logo-144.png`

---

## Cloud Pricing Tiers (Shown in Euros €)

*Note: All pricing is listed in euros (€) per user.*

| Jira Cloud User Tier | Monthly Price (€) | Annual Price (10× Monthly) |
| --- | --- | --- |
| Up to 10 users | **Free (€0)** | **Free (€0)** |
| 11–100 users | **€1.20** / user / month | **€12.00** / user / year |
| 101–250 users | **€0.90** / user / month | **€9.00** / user / year |
| 251–1,000 users | **€0.55** / user / month | **€5.50** / user / year |
| 1,001+ users | **€0.30** / user / month | **€3.00** / user / year |

---

## OAuth Scopes & Security Answers (For Atlassian Review)

| Scope | Justification |
| --- | --- |
| `read:jira-work` | Read-only access to Jira project versions and issue metadata via `api.asUser()` to categorize issues and generate release notes. ClearNotes never creates, edits, or deletes Jira issues. |
| `storage:app` | Persists per-project release note templates and per-issue overrides (custom customer-facing summaries, category overrides, exclusion flags) inside Atlassian Forge App Storage. |

- **External egress:** None (**Runs on Atlassian** eligible).
- **Data residency:** Fully managed within Atlassian Forge Storage following the customer's Jira Cloud site residency.
- **Support channel:** Written email support via `dayinportugal@gmail.com` and GitHub Issues.
