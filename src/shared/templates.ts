import type { DateFormatOption, ReleaseTemplate, VisibleCategory } from "./types.js";
import { DEFAULT_SECTION_ORDER } from "./categorizer.js";

export const DEFAULT_TEMPLATES: ReleaseTemplate[] = [
  {
    id: "saas-changelog",
    name: "Customer Changelog",
    headerTitle: "{{projectName}} {{version}} Release Notes",
    introText:
      "Here is what shipped in {{version}}. All updates are live across your workspace with zero downtime.",
    footerText:
      "Questions or feedback on this release? Reach our team via the in-app support portal.",
    sectionOrder: ["breaking", "feature", "improvement", "fix"],
    dateFormat: "long",
    groupBy: "category",
    includeStatsBanner: true,
    isDefault: true,
  },
  {
    id: "enterprise-bulletin",
    name: "Enterprise Release Bulletin",
    headerTitle: "Release Bulletin — {{version}} ({{date}})",
    introText:
      "This bulletin summarizes production changes delivered in {{version}}, highlighting breaking API updates first for administrator review.",
    footerText:
      "For migration guides and compliance documentation, consult your workspace administrator portal.",
    sectionOrder: ["breaking", "feature", "fix", "improvement"],
    dateFormat: "iso",
    groupBy: "category",
    includeStatsBanner: true,
    isDefault: false,
  },
  {
    id: "engineering-digest",
    name: "Engineering Sprint Digest",
    headerTitle: "{{projectKey}} Engineering Digest — {{version}}",
    introText:
      "Component-grouped technical summary of completed Jira issues, story points, and PR references for {{version}}.",
    footerText:
      "Generated automatically by ClearNotes for Jira Cloud.",
    sectionOrder: ["breaking", "feature", "improvement", "fix"],
    dateFormat: "eu",
    groupBy: "component",
    includeStatsBanner: true,
    isDefault: false,
  },
];

const MONTHS_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function formatReleaseDate(
  isoDate: string,
  format: DateFormatOption
): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return isoDate;
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (monthIdx < 0 || monthIdx > 11 || day < 1 || day > 31) return isoDate;

  if (format === "iso") {
    return `${match[1]}-${match[2]}-${match[3]}`;
  }
  if (format === "eu") {
    return `${match[3]}/${match[2]}/${match[1]}`;
  }
  return `${MONTHS_LONG[monthIdx]} ${day}, ${year}`;
}

export function getDefaultTemplate(): ReleaseTemplate {
  return { ...DEFAULT_TEMPLATES[0], sectionOrder: [...DEFAULT_TEMPLATES[0].sectionOrder] };
}

export function sanitizeSectionOrder(order?: VisibleCategory[]): VisibleCategory[] {
  const valid = new Set<VisibleCategory>(DEFAULT_SECTION_ORDER);
  const result: VisibleCategory[] = [];
  for (const item of order ?? []) {
    if (valid.has(item) && !result.includes(item)) {
      result.push(item);
    }
  }
  for (const fallback of DEFAULT_SECTION_ORDER) {
    if (!result.includes(fallback)) {
      result.push(fallback);
    }
  }
  return result;
}

export function validateTemplate(input: Partial<ReleaseTemplate>): ReleaseTemplate {
  const name = (input.name ?? "").trim();
  if (!name) {
    throw new Error("Template name is required.");
  }
  const id =
    (input.id ?? "").trim() ||
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") ||
    "custom-template";

  const dateFormat: DateFormatOption =
    input.dateFormat === "iso" || input.dateFormat === "eu" || input.dateFormat === "long"
      ? input.dateFormat
      : "long";

  const groupBy = input.groupBy === "component" ? "component" : "category";

  return {
    id,
    name,
    headerTitle: (input.headerTitle ?? "{{projectName}} {{version}} Release Notes").trim(),
    introText: (input.introText ?? "").trim(),
    footerText: (input.footerText ?? "").trim(),
    sectionOrder: sanitizeSectionOrder(input.sectionOrder),
    dateFormat,
    groupBy,
    includeStatsBanner: input.includeStatsBanner ?? true,
    isDefault: Boolean(input.isDefault),
  };
}

export function mergeTemplates(saved: ReleaseTemplate[] = []): ReleaseTemplate[] {
  const byId = new Map<string, ReleaseTemplate>();
  for (const tpl of DEFAULT_TEMPLATES) {
    byId.set(tpl.id, { ...tpl, sectionOrder: [...tpl.sectionOrder] });
  }
  for (const tpl of saved) {
    byId.set(tpl.id, validateTemplate(tpl));
  }
  return Array.from(byId.values());
}
