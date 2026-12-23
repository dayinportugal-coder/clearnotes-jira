import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { categorizeIssues } from "../src/shared/categorizer.js";
import { computeReleaseStats } from "../src/shared/stats.js";
import {
  formatReleaseDate,
  mergeTemplates,
  sanitizeSectionOrder,
  validateTemplate,
} from "../src/shared/templates.js";

describe("templates & stats", () => {
  it("formats ISO dates into iso, eu, and long formats", () => {
    expect(formatReleaseDate("2026-12-23", "iso")).toBe("2026-12-23");
    expect(formatReleaseDate("2026-12-23", "eu")).toBe("23/12/2026");
    expect(formatReleaseDate("2026-12-23", "long")).toBe("December 23, 2026");
  });

  it("validates templates and rejects empty names", () => {
    expect(() => validateTemplate({ name: "   " })).toThrow(/required/i);
    const tpl = validateTemplate({
      name: "Quarterly Executive Summary",
      dateFormat: "eu",
      groupBy: "component",
    });
    expect(tpl.id).toBe("quarterly-executive-summary");
    expect(tpl.dateFormat).toBe("eu");
    expect(tpl.groupBy).toBe("component");
    expect(tpl.sectionOrder).toEqual(["breaking", "feature", "improvement", "fix"]);
  });

  it("deduplicates and completes partial section orders", () => {
    expect(sanitizeSectionOrder(["fix", "fix", "feature"])).toEqual([
      "fix",
      "feature",
      "breaking",
      "improvement",
    ]);
  });

  it("merges saved templates with built-in defaults", () => {
    const merged = mergeTemplates([
      {
        id: "custom-ops",
        name: "Ops Patch Notes",
        headerTitle: "Patch {{version}}",
        introText: "Hotfix release",
        footerText: "",
        sectionOrder: ["fix", "breaking", "improvement", "feature"],
        dateFormat: "iso",
        groupBy: "category",
        includeStatsBanner: false,
      },
    ]);
    expect(merged.length).toBe(4);
    expect(merged.some((t) => t.id === "custom-ops")).toBe(true);
  });

  it("computes accurate release stats and customer-ready coverage %", () => {
    const categorized = categorizeIssues([
      {
        key: "A-1",
        summary: "Add multi-region S3 backup encryption",
        issueType: "Story",
        status: "Done",
        labels: [],
        components: ["Storage"],
        storyPoints: 5,
      },
      {
        key: "A-2",
        summary: "[TECH] tune gc flags",
        issueType: "Task",
        status: "Done",
        labels: [],
        components: ["Core"],
        storyPoints: 3,
      },
      {
        key: "A-3",
        summary: "Internal pipeline cleanup",
        issueType: "Task",
        status: "Done",
        labels: ["internal"],
        components: ["CI"],
        storyPoints: 2,
      },
    ]);

    const stats = computeReleaseStats(categorized);
    expect(stats.totalIssues).toBe(3);
    expect(stats.includedIssues).toBe(2);
    expect(stats.excludedIssues).toBe(1);
    expect(stats.featureCount).toBe(1);
    expect(stats.improvementCount).toBe(1);
    expect(stats.customerReadyCount).toBe(1);
    expect(stats.coveragePercent).toBe(50);
    expect(stats.totalStoryPoints).toBe(8);
  });

  it("manifest.yml enforces Runs on Atlassian read-only scopes and both Jira modules", () => {
    const manifest = readFileSync(
      resolve(process.cwd(), "manifest.yml"),
      "utf8"
    );
    expect(manifest).toContain("jira:projectPage:");
    expect(manifest).toContain("jira:issuePanel:");
    expect(manifest).toContain("read:jira-work");
    expect(manifest).toContain("storage:app");
    expect(manifest).not.toContain("write:jira-work");
    expect(manifest).not.toContain("external:");
  });
});
