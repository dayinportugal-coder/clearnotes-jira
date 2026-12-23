import Resolver from "@forge/resolver";
import api, { route, storage } from "@forge/api";
import { categorizeIssue, categorizeIssues } from "../shared/categorizer.js";
import { formatReleaseNotes } from "../shared/formatter.js";
import { computeReleaseStats } from "../shared/stats.js";
import {
  getDefaultTemplate,
  mergeTemplates,
  validateTemplate,
} from "../shared/templates.js";
import type {
  AudienceMode,
  ExportFormat,
  IssueOverride,
  JiraIssueInput,
  ReleaseMetadata,
  ReleaseTemplate,
} from "../shared/types.js";

const resolver = new Resolver();

function overridesKey(projectKey: string): string {
  return `clearnotes:overrides:${projectKey.toUpperCase()}`;
}

function templatesKey(projectKey: string): string {
  return `clearnotes:templates:${projectKey.toUpperCase()}`;
}

interface JiraVersionRaw {
  id: string;
  name: string;
  description?: string;
  released?: boolean;
  releaseDate?: string;
  archived?: boolean;
}

interface JiraIssueRaw {
  key: string;
  fields: {
    summary?: string;
    issuetype?: { name?: string };
    status?: { name?: string };
    labels?: string[];
    components?: Array<{ name?: string }>;
    assignee?: { displayName?: string } | null;
    customfield_10016?: number | null;
    fixVersions?: Array<{ name?: string }>;
    description?: unknown;
  };
}

function mapJiraIssue(raw: JiraIssueRaw): JiraIssueInput {
  const f = raw.fields ?? {};
  return {
    key: raw.key,
    summary: f.summary ?? "",
    issueType: f.issuetype?.name ?? "Task",
    status: f.status?.name ?? "Done",
    labels: Array.isArray(f.labels) ? f.labels : [],
    components: Array.isArray(f.components)
      ? f.components.map((c) => c.name ?? "").filter(Boolean)
      : [],
    assignee: f.assignee?.displayName ?? null,
    storyPoints: typeof f.customfield_10016 === "number" ? f.customfield_10016 : null,
    fixVersions: Array.isArray(f.fixVersions)
      ? f.fixVersions.map((v) => v.name ?? "").filter(Boolean)
      : [],
  };
}

async function loadOverrides(projectKey: string): Promise<Record<string, IssueOverride>> {
  const data = await storage.get(overridesKey(projectKey));
  if (data && typeof data === "object" && !Array.isArray(data)) {
    return data as Record<string, IssueOverride>;
  }
  return {};
}

async function loadTemplates(projectKey: string): Promise<ReleaseTemplate[]> {
  const saved = await storage.get(templatesKey(projectKey));
  return mergeTemplates(Array.isArray(saved) ? (saved as ReleaseTemplate[]) : []);
}

resolver.define("getProjectReleases", async (req) => {
  const projectKey = String(req.payload?.projectKey ?? req.context?.extension?.project?.key ?? "");
  if (!projectKey) {
    throw new Error("Missing projectKey.");
  }

  const [versionsRes, projectRes, templates, overrides] = await Promise.all([
    api.asUser().requestJira(route`/rest/api/3/project/${projectKey}/versions`, {
      headers: { Accept: "application/json" },
    }),
    api.asUser().requestJira(route`/rest/api/3/project/${projectKey}`, {
      headers: { Accept: "application/json" },
    }),
    loadTemplates(projectKey),
    loadOverrides(projectKey),
  ]);

  if (!versionsRes.ok) {
    throw new Error(`Failed to load Jira versions (${versionsRes.status})`);
  }

  const rawVersions = (await versionsRes.json()) as JiraVersionRaw[];
  const projectInfo = projectRes.ok
    ? ((await projectRes.json()) as { name?: string; key?: string })
    : { name: projectKey, key: projectKey };

  const versions = rawVersions
    .filter((v) => !v.archived)
    .map((v) => ({
      id: v.id,
      name: v.name,
      description: v.description ?? "",
      released: Boolean(v.released),
      releaseDate: v.releaseDate ?? new Date().toISOString().slice(0, 10),
    }));

  return {
    projectKey,
    projectName: projectInfo.name ?? projectKey,
    versions,
    templates,
    overrideCount: Object.keys(overrides).length,
  };
});

resolver.define("getReleaseIssues", async (req) => {
  const projectKey = String(req.payload?.projectKey ?? req.context?.extension?.project?.key ?? "");
  const versionName = String(req.payload?.versionName ?? "");
  const customJql = typeof req.payload?.jql === "string" ? req.payload.jql.trim() : "";

  if (!projectKey) {
    throw new Error("Missing projectKey.");
  }

  const jql =
    customJql ||
    (versionName
      ? `project = "${projectKey}" AND fixVersion = "${versionName.replace(/"/g, '\\"')}" ORDER BY issuetype ASC, key ASC`
      : `project = "${projectKey}" AND statusCategory = Done ORDER BY updated DESC`);

  const searchRes = await api.asUser().requestJira(route`/rest/api/3/search/jql`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      jql,
      maxResults: 100,
      fields: [
        "summary",
        "issuetype",
        "status",
        "labels",
        "components",
        "assignee",
        "customfield_10016",
        "fixVersions",
      ],
    }),
  });

  if (!searchRes.ok) {
    throw new Error(`Jira JQL search failed (${searchRes.status})`);
  }

  const body = (await searchRes.json()) as { issues?: JiraIssueRaw[] };
  const rawIssues = Array.isArray(body.issues) ? body.issues : [];
  const overrides = await loadOverrides(projectKey);
  const categorized = categorizeIssues(rawIssues.map(mapJiraIssue), overrides);
  const stats = computeReleaseStats(categorized);

  return {
    projectKey,
    versionName,
    issues: categorized,
    stats,
  };
});

resolver.define("getIssuePreview", async (req) => {
  const issueKey = String(req.payload?.issueKey ?? req.context?.extension?.issue?.key ?? "");
  const projectKey = String(
    req.payload?.projectKey ??
      req.context?.extension?.project?.key ??
      issueKey.split("-")[0] ??
      ""
  );

  if (!issueKey) {
    throw new Error("Missing issueKey.");
  }

  const [issueRes, overrides, templates] = await Promise.all([
    api.asUser().requestJira(
      route`/rest/api/3/issue/${issueKey}?fields=summary,issuetype,status,labels,components,assignee,customfield_10016,fixVersions`,
      { headers: { Accept: "application/json" } }
    ),
    loadOverrides(projectKey),
    loadTemplates(projectKey),
  ]);

  if (!issueRes.ok) {
    throw new Error(`Failed to fetch issue ${issueKey} (${issueRes.status})`);
  }

  const raw = (await issueRes.json()) as JiraIssueRaw;
  const override = overrides[issueKey];
  const categorized = categorizeIssue(mapJiraIssue(raw), override);
  const tpl = templates.find((t) => t.isDefault) ?? getDefaultTemplate();

  const meta: ReleaseMetadata = {
    versionName: categorized.fixVersions?.[0] ?? "Upcoming Release",
    releaseDate: new Date().toISOString().slice(0, 10),
    projectKey,
  };

  return {
    issue: categorized,
    override: override ?? null,
    customerPreview: formatReleaseNotes([categorized], meta, {
      format: "markdown",
      audience: "customer",
      template: tpl,
    }),
    internalPreview: formatReleaseNotes([categorized], meta, {
      format: "markdown",
      audience: "internal",
      template: tpl,
    }),
  };
});

resolver.define("saveIssueOverride", async (req) => {
  const projectKey = String(req.payload?.projectKey ?? req.context?.extension?.project?.key ?? "");
  const override = req.payload?.override as IssueOverride | undefined;

  if (!projectKey || !override?.issueKey) {
    throw new Error("Missing projectKey or override.issueKey.");
  }

  const current = await loadOverrides(projectKey);
  current[override.issueKey] = {
    ...override,
    updatedAt: new Date().toISOString(),
  };

  await storage.set(overridesKey(projectKey), current);
  return { ok: true, override: current[override.issueKey] };
});

resolver.define("saveTemplate", async (req) => {
  const projectKey = String(req.payload?.projectKey ?? req.context?.extension?.project?.key ?? "");
  const input = req.payload?.template as Partial<ReleaseTemplate> | undefined;

  if (!projectKey || !input) {
    throw new Error("Missing projectKey or template payload.");
  }

  const validated = validateTemplate(input);
  const existing = await loadTemplates(projectKey);
  const updated = existing
    .filter((t) => t.id !== validated.id)
    .concat(validated);

  await storage.set(templatesKey(projectKey), updated);
  return { ok: true, templates: updated, saved: validated };
});

resolver.define("generateExport", async (req) => {
  const projectKey = String(req.payload?.projectKey ?? req.context?.extension?.project?.key ?? "");
  const format = (req.payload?.format ?? "markdown") as ExportFormat;
  const audience = (req.payload?.audience ?? "customer") as AudienceMode;
  const templateId = String(req.payload?.templateId ?? "saas-changelog");
  const meta = req.payload?.meta as ReleaseMetadata;
  const issues = req.payload?.issues as JiraIssueInput[];

  const [overrides, templates] = await Promise.all([
    loadOverrides(projectKey),
    loadTemplates(projectKey),
  ]);

  const categorized = categorizeIssues(issues ?? [], overrides);
  const template =
    templates.find((t) => t.id === templateId) ?? getDefaultTemplate();

  const content = formatReleaseNotes(categorized, meta, {
    format,
    audience,
    template,
  });

  return { content, stats: computeReleaseStats(categorized) };
});

export const handler = resolver.getDefinitions();
