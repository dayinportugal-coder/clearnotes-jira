import { describe, expect, it } from "vitest";
import { categorizeIssues } from "../src/shared/categorizer.js";
import { escapeHtml, formatReleaseNotes } from "../src/shared/formatter.js";
import { DEFAULT_TEMPLATES, getDefaultTemplate } from "../src/shared/templates.js";
import type { JiraIssueInput, ReleaseMetadata } from "../src/shared/types.js";

const SAMPLE_ISSUES: JiraIssueInput[] = [
  {
    key: "REL-201",
    summary: "Webhook v1 payload deprecated in favor of signed v2 envelope",
    issueType: "Story",
    status: "Done",
    labels: ["breaking-change"],
    components: ["Webhooks"],
    assignee: "Tiago Costa",
    storyPoints: 8,
    prNote: "PR #842",
  },
  {
    key: "REL-202",
    summary: "Scheduled PDF digest exports for workspace admins",
    issueType: "Story",
    status: "Done",
    labels: ["feature"],
    components: ["Reporting"],
    assignee: "Marta Neves",
    storyPoints: 5,
    prNote: "PR #851",
  },
  {
    key: "REL-203",
    summary: "Fix timezone offset drift in weekly audit schedules",
    issueType: "Bug",
    status: "Done",
    labels: ["bugfix"],
    components: ["Reporting"],
    assignee: "Bruno Lima",
    storyPoints: 3,
  },
  {
    key: "REL-204",
    summary: "Upgrade internal CI runner image to Node 24",
    issueType: "Task",
    status: "Done",
    labels: ["internal"],
    components: ["Infra"],
    assignee: "Sofia Reis",
    storyPoints: 2,
  },
];

const META: ReleaseMetadata = {
  versionName: "v2.14.0",
  releaseDate: "2026-12-23",
  projectKey: "REL",
  projectName: "Orbit Cloud",
};

describe("formatter", () => {
  it("generates customer-facing Markdown hiding keys, assignees, and excluded items", () => {
    const categorized = categorizeIssues(SAMPLE_ISSUES);
    const md = formatReleaseNotes(categorized, META, {
      format: "markdown",
      audience: "customer",
      template: getDefaultTemplate(),
    });

    expect(md).toContain("# Orbit Cloud v2.14.0 Release Notes");
    expect(md).toContain("December 23, 2026");
    expect(md).toContain("## Breaking Changes");
    expect(md).toContain("## New Features");
    expect(md).toContain("## Bug Fixes");
    expect(md).not.toContain("REL-201");
    expect(md).not.toContain("Tiago Costa");
    expect(md).not.toContain("PR #842");
    expect(md).not.toContain("CI runner image");
  });

  it("generates internal engineering Markdown with keys, components, assignees, story points, and PR notes", () => {
    const categorized = categorizeIssues(SAMPLE_ISSUES);
    const md = formatReleaseNotes(categorized, META, {
      format: "markdown",
      audience: "internal",
      template: getDefaultTemplate(),
    });

    expect(md).toContain("**[REL-201]**");
    expect(md).toContain("Component: Webhooks");
    expect(md).toContain("Assignee: Tiago Costa");
    expect(md).toContain("8 pts");
    expect(md).toContain("PR #842");
    expect(md).toContain("1 internal excluded");
  });

  it("escapes XSS payloads safely in Customer HTML output", () => {
    const xssIssues = categorizeIssues([
      {
        key: "SEC-9",
        summary: 'Support <script>alert("xss")</script> & "quoted" tags safely',
        issueType: "Bug",
        status: "Done",
        labels: [],
        components: ["Editor"],
      },
    ]);

    const html = formatReleaseNotes(xssIssues, META, {
      format: "html",
      audience: "customer",
      template: getDefaultTemplate(),
    });

    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;");
    expect(escapeHtml("a & 'b' < c > d")).toBe("a &amp; &#39;b&#39; &lt; c &gt; d");
  });

  it("generates valid Slack mrkdwn with section icons and bullet points", () => {
    const categorized = categorizeIssues(SAMPLE_ISSUES);
    const slack = formatReleaseNotes(categorized, META, {
      format: "slack",
      audience: "customer",
      template: getDefaultTemplate(),
    });

    expect(slack).toContain("*Orbit Cloud v2.14.0 Release Notes*");
    expect(slack).toContain(":rotating_light: *Breaking Changes*");
    expect(slack).toContain(":sparkles: *New Features*");
    expect(slack).toContain("• Scheduled PDF digest exports for workspace admins");
  });

  it("generates Confluence Storage XHTML with info and status macros", () => {
    const categorized = categorizeIssues(SAMPLE_ISSUES);
    const conf = formatReleaseNotes(categorized, META, {
      format: "confluence",
      audience: "internal",
      template: getDefaultTemplate(),
    });

    expect(conf).toContain('<ac:structured-macro ac:name="info">');
    expect(conf).toContain('<ac:structured-macro ac:name="status">');
    expect(conf).toContain("<code>REL-202</code>");
  });

  it("supports grouping by component using the Engineering Sprint Digest template", () => {
    const categorized = categorizeIssues(SAMPLE_ISSUES);
    const digestTpl = DEFAULT_TEMPLATES.find((t) => t.id === "engineering-digest")!;
    const md = formatReleaseNotes(categorized, META, {
      format: "markdown",
      audience: "internal",
      template: digestTpl,
    });

    expect(md).toContain("23/12/2026");
    expect(md).toContain("## Reporting");
    expect(md).toContain("## Webhooks");
  });

  it("handles releases where all issues are excluded gracefully", () => {
    const allExcluded = categorizeIssues([SAMPLE_ISSUES[3]]);
    const md = formatReleaseNotes(allExcluded, META, {
      format: "markdown",
      audience: "customer",
      template: getDefaultTemplate(),
    });
    expect(md).toContain("No release-eligible issues selected");
  });
});
