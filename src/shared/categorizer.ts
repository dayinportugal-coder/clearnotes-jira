import type {
  CategorizedIssue,
  IssueOverride,
  JiraIssueInput,
  ReleaseCategory,
  VisibleCategory,
} from "./types.js";

export const CATEGORY_LABELS: Record<ReleaseCategory, string> = {
  breaking: "Breaking Changes",
  feature: "New Features",
  improvement: "Improvements",
  fix: "Bug Fixes",
  excluded: "Excluded (Internal)",
};

export const DEFAULT_SECTION_ORDER: VisibleCategory[] = [
  "breaking",
  "feature",
  "improvement",
  "fix",
];

const EXCLUDED_LABELS = new Set([
  "internal",
  "no-release-notes",
  "skip-changelog",
  "noreleasenotes",
  "chore",
  "infra-only",
]);

const EXCLUDED_ISSUE_TYPES = new Set([
  "sub-task",
  "subtask",
  "chore",
  "technical debt",
  "tech debt",
  "internal",
]);

const BREAKING_LABELS = new Set([
  "breaking-change",
  "breaking",
  "breaking_change",
  "major-change",
]);

const FIX_LABELS = new Set(["bug", "bugfix", "hotfix", "fix", "regression"]);
const FIX_ISSUE_TYPES = new Set(["bug", "defect", "incident", "problem"]);

const FEATURE_LABELS = new Set(["feature", "new-feature", "capability"]);
const FEATURE_ISSUE_TYPES = new Set(["story", "new feature", "feature", "epic"]);

const IMPROVEMENT_LABELS = new Set([
  "improvement",
  "enhancement",
  "performance",
  "perf",
  "ux",
]);
const IMPROVEMENT_ISSUE_TYPES = new Set([
  "improvement",
  "enhancement",
  "task",
  "change",
]);

const INTERNAL_SUMMARY_PREFIX =
  /^(\[(?:tech|wip|internal|chore|ci|dev)\]|(?:chore|refactor|ci|build|test)\s*(?:\([^)]+\))?:)/i;

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

export function detectAutoCategory(issue: JiraIssueInput): {
  category: ReleaseCategory;
  exclusionReason?: string;
} {
  const normLabels = (issue.labels ?? []).map(normalize);
  const normType = normalize(issue.issueType || "");

  for (const label of normLabels) {
    if (EXCLUDED_LABELS.has(label)) {
      return { category: "excluded", exclusionReason: `Label "${label}"` };
    }
  }

  if (EXCLUDED_ISSUE_TYPES.has(normType)) {
    return {
      category: "excluded",
      exclusionReason: `Issue type "${issue.issueType}"`,
    };
  }

  for (const label of normLabels) {
    if (BREAKING_LABELS.has(label)) {
      return { category: "breaking" };
    }
  }

  if (FIX_ISSUE_TYPES.has(normType) || normLabels.some((l) => FIX_LABELS.has(l))) {
    return { category: "fix" };
  }

  if (
    FEATURE_ISSUE_TYPES.has(normType) ||
    normLabels.some((l) => FEATURE_LABELS.has(l))
  ) {
    return { category: "feature" };
  }

  if (
    IMPROVEMENT_ISSUE_TYPES.has(normType) ||
    normLabels.some((l) => IMPROVEMENT_LABELS.has(l))
  ) {
    return { category: "improvement" };
  }

  return { category: "improvement" };
}

export function isSummaryCustomerReady(summary: string): boolean {
  const trimmed = summary.trim();
  if (trimmed.length < 12) return false;
  if (INTERNAL_SUMMARY_PREFIX.test(trimmed)) return false;
  return true;
}

export function categorizeIssue(
  issue: JiraIssueInput,
  override?: IssueOverride
): CategorizedIssue {
  const auto = detectAutoCategory(issue);
  let category: ReleaseCategory = auto.category;
  let exclusionReason: string | undefined = auto.exclusionReason;

  if (override) {
    if (override.excluded === true) {
      category = "excluded";
      exclusionReason = "Manually excluded";
    } else if (override.excluded === false) {
      if (override.category) {
        category = override.category;
      } else if (auto.category === "excluded") {
        category = "improvement";
      }
      exclusionReason = undefined;
    } else if (override.category && category !== "excluded") {
      category = override.category;
    }
  }

  const customSummary = override?.customSummary?.trim() ?? "";
  const customerNote = override?.customerNote?.trim() ?? "";
  const hasCustomSummary = customSummary.length > 0;
  const effectiveSummary = hasCustomSummary ? customSummary : issue.summary.trim();
  const isExcluded = category === "excluded";

  const customerReady =
    !isExcluded &&
    (hasCustomSummary ||
      customerNote.length > 0 ||
      isSummaryCustomerReady(effectiveSummary));

  return {
    ...issue,
    category,
    autoCategory: auto.category,
    effectiveSummary,
    customerNote,
    hasCustomSummary,
    isExcluded,
    exclusionReason,
    customerReady,
  };
}

export function categorizeIssues(
  issues: JiraIssueInput[],
  overrides: Record<string, IssueOverride> = {}
): CategorizedIssue[] {
  return issues.map((issue) => categorizeIssue(issue, overrides[issue.key]));
}
