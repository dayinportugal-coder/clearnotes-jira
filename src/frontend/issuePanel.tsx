import React, { useCallback, useEffect, useState } from "react";
import ForgeReconciler, {
  Box,
  Button,
  Heading,
  Inline,
  Lozenge,
  SectionMessage,
  Select,
  Spinner,
  Stack,
  Text,
  TextArea,
  Textfield,
  Toggle,
  useProductContext,
} from "@forge/react";
import { invoke } from "@forge/bridge";
import { CATEGORY_LABELS } from "../shared/categorizer.js";
import type { CategorizedIssue, IssueOverride, VisibleCategory } from "../shared/types.js";

interface IssuePreviewPayload {
  issue: CategorizedIssue;
  override: IssueOverride | null;
  customerPreview: string;
  internalPreview: string;
}

const IssuePanelApp = () => {
  const context = useProductContext();
  const ext = context?.extension as
    | { issue?: { key?: string }; project?: { key?: string } }
    | undefined;
  const issueKey = ext?.issue?.key ?? "";
  const projectKey = ext?.project?.key ?? issueKey.split("-")[0] ?? "";

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [issue, setIssue] = useState<CategorizedIssue | null>(null);
  const [excluded, setExcluded] = useState(false);
  const [category, setCategory] = useState<VisibleCategory>("feature");
  const [customSummary, setCustomSummary] = useState("");
  const [customerNote, setCustomerNote] = useState("");

  const load = useCallback(async () => {
    if (!issueKey) return;
    setLoading(true);
    try {
      const res = (await invoke("getIssuePreview", {
        issueKey,
        projectKey,
      })) as IssuePreviewPayload;
      setIssue(res.issue);
      setExcluded(res.issue.isExcluded);
      setCategory(
        res.issue.category === "excluded" ? "improvement" : res.issue.category
      );
      setCustomSummary(res.override?.customSummary ?? res.issue.effectiveSummary);
      setCustomerNote(res.override?.customerNote ?? "");
    } finally {
      setLoading(false);
    }
  }, [issueKey, projectKey]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async () => {
    if (!issueKey) return;
    setSaving(true);
    setSavedNotice(false);
    try {
      const override: IssueOverride = {
        issueKey,
        excluded,
        category,
        customSummary,
        customerNote,
      };
      await invoke("saveIssueOverride", { projectKey, override });
      setSavedNotice(true);
      await load();
    } finally {
      setSaving(false);
    }
  };

  if (loading || !issue) {
    return (
      <Box padding="space.200">
        <Spinner size="small" />
      </Box>
    );
  }

  return (
    <Box padding="space.200">
      <Stack space="space.200">
        <Inline spread="space-between" alignBlock="center">
          <Heading size="small">Release Note Preview</Heading>
          <Lozenge appearance={excluded ? "default" : "inprogress"}>
            {excluded ? "Excluded" : CATEGORY_LABELS[category]}
          </Lozenge>
        </Inline>

        {savedNotice ? (
          <SectionMessage appearance="success" title="Saved">
            <Text>Release note override saved for {issueKey}.</Text>
          </SectionMessage>
        ) : null}

        <Inline space="space.150" alignBlock="center">
          <Text>Exclude from release notes</Text>
          <Toggle isChecked={excluded} onChange={() => setExcluded((v) => !v)} />
        </Inline>

        {!excluded ? (
          <Stack space="space.150">
            <Select
              options={[
                { label: "Breaking Changes", value: "breaking" },
                { label: "New Features", value: "feature" },
                { label: "Improvements", value: "improvement" },
                { label: "Bug Fixes", value: "fix" },
              ]}
              value={{ label: CATEGORY_LABELS[category], value: category }}
              onChange={(opt) => {
                const val = (opt as { value?: VisibleCategory } | null)?.value;
                if (val) setCategory(val);
              }}
            />
            <Textfield
              value={customSummary}
              onChange={(e) => setCustomSummary(e.target.value)}
              placeholder="Customer-facing summary"
            />
            <TextArea
              value={customerNote}
              onChange={(e) => setCustomerNote(e.target.value)}
              placeholder="Optional customer context or migration note"
            />
          </Stack>
        ) : null}

        <Button appearance="primary" isDisabled={saving} onClick={handleSave}>
          {saving ? "Saving..." : "Save Release Note Settings"}
        </Button>
      </Stack>
    </Box>
  );
};

ForgeReconciler.render(<IssuePanelApp />);
