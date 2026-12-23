import React, { useCallback, useEffect, useMemo, useState } from "react";
import ForgeReconciler, {
  Box,
  Button,
  CodeBlock,
  DynamicTable,
  Heading,
  Inline,
  Lozenge,
  SectionMessage,
  Select,
  Spinner,
  Stack,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  Text,
  TextArea,
  Textfield,
  Toggle,
  useProductContext,
} from "@forge/react";
import { invoke } from "@forge/bridge";
import { CATEGORY_LABELS } from "../shared/categorizer.js";
import { formatReleaseNotes } from "../shared/formatter.js";
import { getDefaultTemplate } from "../shared/templates.js";
import type {
  AudienceMode,
  CategorizedIssue,
  ExportFormat,
  IssueOverride,
  ReleaseStats,
  ReleaseTemplate,
  VisibleCategory,
} from "../shared/types.js";

interface VersionItem {
  id: string;
  name: string;
  description: string;
  released: boolean;
  releaseDate: string;
}

interface ReleasesPayload {
  projectKey: string;
  projectName: string;
  versions: VersionItem[];
  templates: ReleaseTemplate[];
}

interface IssuesPayload {
  projectKey: string;
  versionName: string;
  issues: CategorizedIssue[];
  stats: ReleaseStats;
}

const LOZENGE_APPEARANCE: Record<string, "removed" | "inprogress" | "success" | "moved" | "default"> = {
  breaking: "removed",
  feature: "inprogress",
  improvement: "success",
  fix: "moved",
  excluded: "default",
};

const ProjectPageApp = () => {
  const context = useProductContext();
  const projectKey =
    (context?.extension as { project?: { key?: string } } | undefined)?.project?.key ?? "";

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [projectName, setProjectName] = useState("");
  const [versions, setVersions] = useState<VersionItem[]>([]);
  const [selectedVersion, setSelectedVersion] = useState<string>("");
  const [templates, setTemplates] = useState<ReleaseTemplate[]>([getDefaultTemplate()]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("saas-changelog");
  const [issues, setIssues] = useState<CategorizedIssue[]>([]);
  const [stats, setStats] = useState<ReleaseStats | null>(null);
  const [audience, setAudience] = useState<AudienceMode>("customer");
  const [exportFormat, setExportFormat] = useState<ExportFormat>("markdown");
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [draftSummary, setDraftSummary] = useState("");
  const [draftCategory, setDraftCategory] = useState<VisibleCategory>("feature");

  const loadIssues = useCallback(
    async (pKey: string, vName: string) => {
      if (!pKey) return;
      setLoading(true);
      setError(null);
      try {
        const res = (await invoke("getReleaseIssues", {
          projectKey: pKey,
          versionName: vName,
        })) as IssuesPayload;
        setIssues(res.issues);
        setStats(res.stats);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load issues.");
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!projectKey) return;
    let active = true;
    (async () => {
      try {
        const data = (await invoke("getProjectReleases", {
          projectKey,
        })) as ReleasesPayload;
        if (!active) return;
        setProjectName(data.projectName);
        setVersions(data.versions);
        setTemplates(data.templates);
        const initialVersion = data.versions[0]?.name ?? "";
        setSelectedVersion(initialVersion);
        await loadIssues(projectKey, initialVersion);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to initialize ClearNotes.");
          setLoading(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [projectKey, loadIssues]);

  const activeTemplate = useMemo(
    () => templates.find((t) => t.id === selectedTemplateId) ?? getDefaultTemplate(),
    [templates, selectedTemplateId]
  );

  const activeVersionObj = useMemo(
    () => versions.find((v) => v.name === selectedVersion),
    [versions, selectedVersion]
  );

  const renderedOutput = useMemo(() => {
    return formatReleaseNotes(
      issues,
      {
        versionName: selectedVersion || "Latest Release",
        releaseDate: activeVersionObj?.releaseDate ?? new Date().toISOString().slice(0, 10),
        projectKey: projectKey || "PROJ",
        projectName: projectName || projectKey || "Project",
      },
      {
        format: exportFormat,
        audience,
        template: activeTemplate,
      }
    );
  }, [issues, selectedVersion, activeVersionObj, projectKey, projectName, exportFormat, audience, activeTemplate]);

  const handleToggleExclude = async (issue: CategorizedIssue) => {
    setSavingKey(issue.key);
    try {
      const override: IssueOverride = {
        issueKey: issue.key,
        excluded: !issue.isExcluded,
      };
      await invoke("saveIssueOverride", { projectKey, override });
      await loadIssues(projectKey, selectedVersion);
    } finally {
      setSavingKey(null);
    }
  };

  const handleSaveInlineEdit = async () => {
    if (!editingKey) return;
    setSavingKey(editingKey);
    try {
      const override: IssueOverride = {
        issueKey: editingKey,
        excluded: false,
        category: draftCategory,
        customSummary: draftSummary,
      };
      await invoke("saveIssueOverride", { projectKey, override });
      setEditingKey(null);
      await loadIssues(projectKey, selectedVersion);
    } finally {
      setSavingKey(null);
    }
  };

  if (loading && issues.length === 0) {
    return (
      <Box padding="space.400">
        <Inline space="space.150" alignBlock="center">
          <Spinner size="medium" />
          <Text>Loading Jira versions and release issues...</Text>
        </Inline>
      </Box>
    );
  }

  return (
    <Box padding="space.300">
      <Stack space="space.300">
        <Inline spread="space-between" alignBlock="center">
          <Stack space="space.050">
            <Heading size="large">ClearNotes — Release Notes</Heading>
            <Text>
              Generate customer-ready changelogs and engineering digests directly from Jira versions.
            </Text>
          </Stack>
          <Inline space="space.150" alignBlock="center">
            <Text>Internal mode</Text>
            <Toggle
              isChecked={audience === "internal"}
              onChange={() =>
                setAudience((prev) => (prev === "customer" ? "internal" : "customer"))
              }
            />
          </Inline>
        </Inline>

        {error ? (
          <SectionMessage appearance="error" title="Could not load release data">
            <Text>{error}</Text>
          </SectionMessage>
        ) : null}

        <Inline space="space.200" alignBlock="end">
          <Box>
            <Select
              options={versions.map((v) => ({ label: v.name, value: v.name }))}
              value={
                selectedVersion
                  ? { label: selectedVersion, value: selectedVersion }
                  : undefined
              }
              onChange={(opt) => {
                const next = (opt as { value?: string } | null)?.value ?? "";
                setSelectedVersion(next);
                void loadIssues(projectKey, next);
              }}
              placeholder="Select Fix Version"
            />
          </Box>
          <Box>
            <Select
              options={templates.map((t) => ({ label: t.name, value: t.id }))}
              value={{ label: activeTemplate.name, value: activeTemplate.id }}
              onChange={(opt) => {
                const next = (opt as { value?: string } | null)?.value ?? "saas-changelog";
                setSelectedTemplateId(next);
              }}
              placeholder="Select Template"
            />
          </Box>
        </Inline>

        {stats ? (
          <Inline space="space.200">
            <Lozenge appearance="inprogress">Included: {stats.includedIssues}</Lozenge>
            <Lozenge appearance="success">Features: {stats.featureCount}</Lozenge>
            <Lozenge appearance="moved">Fixes: {stats.fixCount}</Lozenge>
            <Lozenge appearance="removed">Breaking: {stats.breakingCount}</Lozenge>
            <Lozenge>Excluded: {stats.excludedIssues}</Lozenge>
            <Lozenge appearance="success">Coverage: {stats.coveragePercent}%</Lozenge>
          </Inline>
        ) : null}

        <Tabs id="clearnotes-main-tabs">
          <TabList>
            <Tab>Export Preview</Tab>
            <Tab>Issues & Overrides ({issues.length})</Tab>
          </TabList>

          <TabPanel>
            <Stack space="space.200">
              <Inline space="space.100">
                {(["markdown", "html", "slack", "confluence"] as ExportFormat[]).map(
                  (fmt) => (
                    <Button
                      key={fmt}
                      appearance={exportFormat === fmt ? "primary" : "subtle"}
                      onClick={() => setExportFormat(fmt)}
                    >
                      {fmt.toUpperCase()}
                    </Button>
                  )
                )}
              </Inline>
              <CodeBlock
                language={exportFormat === "html" || exportFormat === "confluence" ? "xml" : "markdown"}
                text={renderedOutput}
              />
            </Stack>
          </TabPanel>

          <TabPanel>
            <Stack space="space.200">
              {editingKey ? (
                <Box padding="space.200">
                  <Stack space="space.150">
                    <Heading size="small">Edit Customer-Facing Summary ({editingKey})</Heading>
                    <Textfield
                      value={draftSummary}
                      onChange={(e) => setDraftSummary(e.target.value)}
                      placeholder="Customer-facing release note summary"
                    />
                    <Select
                      options={[
                        { label: "Breaking Changes", value: "breaking" },
                        { label: "New Features", value: "feature" },
                        { label: "Improvements", value: "improvement" },
                        { label: "Bug Fixes", value: "fix" },
                      ]}
                      value={{
                        label: CATEGORY_LABELS[draftCategory],
                        value: draftCategory,
                      }}
                      onChange={(opt) => {
                        const val = (opt as { value?: VisibleCategory } | null)?.value;
                        if (val) setDraftCategory(val);
                      }}
                    />
                    <Inline space="space.100">
                      <Button appearance="primary" onClick={handleSaveInlineEdit}>
                        Save Override
                      </Button>
                      <Button appearance="subtle" onClick={() => setEditingKey(null)}>
                        Cancel
                      </Button>
                    </Inline>
                  </Stack>
                </Box>
              ) : null}

              <DynamicTable
                head={{
                  cells: [
                    { key: "key", content: "Issue" },
                    { key: "summary", content: "Release Note Summary" },
                    { key: "category", content: "Category" },
                    { key: "actions", content: "Actions" },
                  ],
                }}
                rows={issues.map((issue) => ({
                  key: issue.key,
                  cells: [
                    { key: "key", content: issue.key },
                    { key: "summary", content: issue.effectiveSummary },
                    {
                      key: "category",
                      content: (
                        <Lozenge appearance={LOZENGE_APPEARANCE[issue.category] ?? "default"}>
                          {CATEGORY_LABELS[issue.category]}
                        </Lozenge>
                      ),
                    },
                    {
                      key: "actions",
                      content: (
                        <Inline space="space.100">
                          <Button
                            appearance="subtle"
                            isDisabled={savingKey === issue.key}
                            onClick={() => {
                              setEditingKey(issue.key);
                              setDraftSummary(issue.effectiveSummary);
                              setDraftCategory(
                                issue.category === "excluded" ? "improvement" : issue.category
                              );
                            }}
                          >
                            Edit
                          </Button>
                          <Button
                            appearance="subtle"
                            isDisabled={savingKey === issue.key}
                            onClick={() => void handleToggleExclude(issue)}
                          >
                            {issue.isExcluded ? "Include" : "Exclude"}
                          </Button>
                        </Inline>
                      ),
                    },
                  ],
                }))}
              />
            </Stack>
          </TabPanel>
        </Tabs>
      </Stack>
    </Box>
  );
};

ForgeReconciler.render(<ProjectPageApp />);
