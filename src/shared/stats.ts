import type { CategorizedIssue, ReleaseStats } from "./types.js";

export function computeReleaseStats(issues: CategorizedIssue[]): ReleaseStats {
  let includedIssues = 0;
  let excludedIssues = 0;
  let breakingCount = 0;
  let featureCount = 0;
  let improvementCount = 0;
  let fixCount = 0;
  let customerReadyCount = 0;
  let totalStoryPoints = 0;

  for (const issue of issues) {
    if (issue.isExcluded || issue.category === "excluded") {
      excludedIssues += 1;
      continue;
    }

    includedIssues += 1;
    if (issue.category === "breaking") breakingCount += 1;
    else if (issue.category === "feature") featureCount += 1;
    else if (issue.category === "improvement") improvementCount += 1;
    else if (issue.category === "fix") fixCount += 1;

    if (issue.customerReady) customerReadyCount += 1;
    if (typeof issue.storyPoints === "number" && Number.isFinite(issue.storyPoints)) {
      totalStoryPoints += issue.storyPoints;
    }
  }

  const coveragePercent =
    includedIssues === 0
      ? 100
      : Math.round((customerReadyCount / includedIssues) * 100);

  return {
    totalIssues: issues.length,
    includedIssues,
    excludedIssues,
    breakingCount,
    featureCount,
    improvementCount,
    fixCount,
    customerReadyCount,
    coveragePercent,
    totalStoryPoints,
  };
}
