# ClearNotes — Automated Release Notes & Changelog Generator for Jira Cloud

100% Atlassian Forge (**Runs on Atlassian**, zero external servers, zero data egress).

- **Live Demo & Docs (planned GitHub Pages):** https://dayinportugal-coder.github.io/clearnotes-jira/
- **Vendor:** Pedro Carvalho (Day in Portugal) — `dayinportugal@gmail.com`
- **Pricing:** Free up to 10 users; **€1.20/user/month** (11–100 users), volume tiers scaling down to **€0.30/user/month**.

## Features
- **Jira Project Page (`jira:projectPage`):** Select Fix Versions or Sprints, filter by category, toggle Customer-Facing vs. Internal/Engineering audience, and export in 4 formats.
- **Jira Issue Panel (`jira:issuePanel`):** Preview how any issue appears in the next changelog and save per-issue customer-facing summary/category overrides or exclusions without modifying the Jira issue.
- **4 Export Formats:** Markdown (`.md`), XSS-safe Customer HTML (`.html`), Slack mrkdwn, and Confluence Storage XHTML.
- **Reusable Templates:** Save header, intro, footer, section order, date format (`iso` / `eu` / `long`), and group-by (`category` / `component`) in Forge Storage.
- **Release Metrics:** Live stats for total/included/excluded issues, features, fixes, breaking changes, story points, and customer-ready coverage %.

## Development & Verification
```bash
npm install
npm run typecheck
npm test
```

## Forge Scopes
- `read:jira-work` (read-only via `api.asUser()`)
- `storage:app` (Atlassian Forge App Storage)
