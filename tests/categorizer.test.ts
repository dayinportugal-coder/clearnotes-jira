import { describe, expect, it } from "vitest";
import {
  categorizeIssue,
  categorizeIssues,
  detectAutoCategory,
  isSummaryCustomerReady,
} from "../src/shared/categorizer.js";
import type { JiraIssueInput } from "../src/shared/types.js";

function makeIssue(partial: Partial<JiraIssueInput> = {}): JiraIssueInput {
  return {
    key: "CORE-101",
    summary: "Add single sign-on SAML group mapping for enterprise workspaces",
    issueType: "Story",
    status: "Done",
    labels: [],
    components: ["Auth"],
    assignee: "Ana Silva",
    storyPoints: 5,
    ...partial,
  };
}

describe("categorizer", () => {
  it("classifies Story as New Features", () => {
    const res = detectAutoCategory(makeIssue({ issueType: "Story" }));
    expect(res.category).toBe("feature");
  });

  it("classifies Bug as Bug Fixes", () => {
    const res = detectAutoCategory(makeIssue({ issueType: "Bug" }));
    expect(res.category).toBe("fix");
  });

  it("classifies Task/Improvement as Improvements", () => {
    const res = detectAutoCategory(makeIssue({ issueType: "Task" }));
    expect(res.category).toBe("improvement");
  });

  it("prioritizes breaking-change label over Story or Bug issue type", () => {
    const res = detectAutoCategory(
      makeIssue({ issueType: "Story", labels: ["api", "breaking-change"] })
    );
    expect(res.category).toBe("breaking");
  });

  it("excludes issues with internal or no-release-notes labels", () => {
    const a = detectAutoCategory(makeIssue({ labels: ["internal"] }));
    const b = detectAutoCategory(makeIssue({ labels: ["no-release-notes"] }));
    expect(a.category).toBe("excluded");
    expect(a.exclusionReason).toContain("internal");
    expect(b.category).toBe("excluded");
  });

  it("excludes Sub-task and Technical Debt issue types automatically", () => {
    expect(detectAutoCategory(makeIssue({ issueType: "Sub-task" })).category).toBe("excluded");
    expect(detectAutoCategory(makeIssue({ issueType: "Technical Debt" })).category).toBe("excluded");
  });

  it("applies manual exclusion and manual re-inclusion overrides", () => {
    const excluded = categorizeIssue(makeIssue(), {
      issueKey: "CORE-101",
      excluded: true,
    });
    expect(excluded.isExcluded).toBe(true);
    expect(excluded.category).toBe("excluded");

    const reincluded = categorizeIssue(
      makeIssue({ labels: ["internal"] }),
      {
        issueKey: "CORE-101",
        excluded: false,
        category: "feature",
        customSummary: "Audit log retention now supports 365-day archives",
      }
    );
    expect(reincluded.isExcluded).toBe(false);
    expect(reincluded.category).toBe("feature");
    expect(reincluded.hasCustomSummary).toBe(true);
    expect(reincluded.effectiveSummary).toBe(
      "Audit log retention now supports 365-day archives"
    );
  });

  it("flags raw technical summaries as not customer-ready unless overridden", () => {
    expect(isSummaryCustomerReady("[TECH] migrate redis pool")).toBe(false);
    expect(isSummaryCustomerReady("chore(deps): bump vitest")).toBe(false);
    expect(isSummaryCustomerReady("Fix bug")).toBe(false);
    expect(isSummaryCustomerReady("Export release notes directly to Slack channels")).toBe(true);

    const rawIssue = makeIssue({ summary: "[WIP] refactor oauth middleware" });
    expect(categorizeIssue(rawIssue).customerReady).toBe(false);
    expect(
      categorizeIssue(rawIssue, {
        issueKey: rawIssue.key,
        customSummary: "Faster OAuth token refresh for high-concurrency workspaces",
      }).customerReady
    ).toBe(true);
  });

  it("batch-categorizes issues with an overrides map", () => {
    const issues = [
      makeIssue({ key: "CORE-1", issueType: "Story" }),
      makeIssue({ key: "CORE-2", issueType: "Bug" }),
    ];
    const result = categorizeIssues(issues, {
      "CORE-2": { issueKey: "CORE-2", excluded: true },
    });
    expect(result[0].category).toBe("feature");
    expect(result[1].isExcluded).toBe(true);
  });
});
