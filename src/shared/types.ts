export type ReleaseCategory =
  | "breaking"
  | "feature"
  | "improvement"
  | "fix"
  | "excluded";

export type VisibleCategory = Exclude<ReleaseCategory, "excluded">;

export type AudienceMode = "customer" | "internal";

export type ExportFormat = "markdown" | "html" | "slack" | "confluence";

export type DateFormatOption = "iso" | "long" | "eu";

export type GroupByOption = "category" | "component";

export interface JiraIssueInput {
  key: string;
  summary: string;
  issueType: string;
  status: string;
  labels: string[];
  components: string[];
  assignee?: string | null;
  storyPoints?: number | null;
  description?: string | null;
  prNote?: string | null;
  fixVersions?: string[];
  sprintName?: string | null;
  url?: string | null;
}

export interface IssueOverride {
  issueKey: string;
  excluded?: boolean;
  category?: VisibleCategory;
  customSummary?: string;
  customerNote?: string;
  updatedAt?: string;
}

export interface CategorizedIssue extends JiraIssueInput {
  category: ReleaseCategory;
  autoCategory: ReleaseCategory;
  effectiveSummary: string;
  customerNote: string;
  hasCustomSummary: boolean;
  isExcluded: boolean;
  exclusionReason?: string;
  customerReady: boolean;
}

export interface ReleaseTemplate {
  id: string;
  name: string;
  headerTitle: string;
  introText: string;
  footerText: string;
  sectionOrder: VisibleCategory[];
  dateFormat: DateFormatOption;
  groupBy: GroupByOption;
  includeStatsBanner: boolean;
  isDefault?: boolean;
}

export interface ReleaseMetadata {
  versionName: string;
  releaseDate: string; // ISO YYYY-MM-DD
  projectKey: string;
  projectName?: string;
}

export interface ReleaseStats {
  totalIssues: number;
  includedIssues: number;
  excludedIssues: number;
  breakingCount: number;
  featureCount: number;
  improvementCount: number;
  fixCount: number;
  customerReadyCount: number;
  coveragePercent: number;
  totalStoryPoints: number;
}
