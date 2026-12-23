import type {
  AudienceMode,
  CategorizedIssue,
  ExportFormat,
  ReleaseMetadata,
  ReleaseTemplate,
  VisibleCategory,
} from "./types.js";
import { CATEGORY_LABELS } from "./categorizer.js";
import { computeReleaseStats } from "./stats.js";
import { formatReleaseDate, sanitizeSectionOrder } from "./templates.js";

export interface FormatOptions {
  format: ExportFormat;
  audience: AudienceMode;
  template: ReleaseTemplate;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function escapeSlackMrkdwn(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function escapeXml(value: string): string {
  return escapeHtml(value);
}

function interpolate(
  text: string,
  meta: ReleaseMetadata,
  formattedDate: string
): string {
  return text
    .replace(/\{\{version\}\}/g, meta.versionName)
    .replace(/\{\{date\}\}/g, formattedDate)
    .replace(/\{\{projectKey\}\}/g, meta.projectKey)
    .replace(/\{\{projectName\}\}/g, meta.projectName || meta.projectKey);
}

interface SectionGroup {
  id: string;
  title: string;
  items: CategorizedIssue[];
}

function groupIssues(
  included: CategorizedIssue[],
  template: ReleaseTemplate
): SectionGroup[] {
  if (template.groupBy === "component") {
    const byComp = new Map<string, CategorizedIssue[]>();
    for (const issue of included) {
      const comp =
        issue.components && issue.components.length > 0
          ? issue.components[0]
          : "General";
      const list = byComp.get(comp) ?? [];
      list.push(issue);
      byComp.set(comp, list);
    }
    return Array.from(byComp.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([title, items]) => ({
        id: title.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        title,
        items,
      }));
  }

  const order: VisibleCategory[] = sanitizeSectionOrder(template.sectionOrder);
  const groups: SectionGroup[] = [];
  for (const cat of order) {
    const items = included.filter((i) => i.category === cat);
    if (items.length > 0) {
      groups.push({
        id: cat,
        title: CATEGORY_LABELS[cat],
        items,
      });
    }
  }
  return groups;
}

function internalMetaParts(issue: CategorizedIssue): string[] {
  const parts: string[] = [];
  if (issue.components && issue.components.length > 0) {
    parts.push(`Component: ${issue.components.join(", ")}`);
  }
  if (issue.assignee) {
    parts.push(`Assignee: ${issue.assignee}`);
  }
  if (typeof issue.storyPoints === "number") {
    parts.push(`${issue.storyPoints} pts`);
  }
  if (issue.prNote) {
    parts.push(issue.prNote);
  }
  return parts;
}

function formatMarkdown(
  groups: SectionGroup[],
  title: string,
  formattedDate: string,
  intro: string,
  footer: string,
  statsLine: string | null,
  audience: AudienceMode
): string {
  const lines: string[] = [];
  lines.push(`# ${title}`);
  lines.push(`_Released on ${formattedDate}_`);
  if (statsLine) {
    lines.push("");
    lines.push(`> ${statsLine}`);
  }
  if (intro) {
    lines.push("");
    lines.push(intro);
  }

  if (groups.length === 0) {
    lines.push("");
    lines.push("_No release-eligible issues selected for this version._");
  } else {
    for (const group of groups) {
      lines.push("");
      lines.push(`## ${group.title}`);
      lines.push("");
      for (const issue of group.items) {
        if (audience === "customer") {
          lines.push(`- **${issue.effectiveSummary}**`);
          if (issue.customerNote) {
            lines.push(`  ${issue.customerNote}`);
          }
        } else {
          const meta = internalMetaParts(issue);
          const suffix = meta.length > 0 ? ` — _${meta.join(" | ")}_` : "";
          lines.push(`- **[${issue.key}]** ${issue.effectiveSummary}${suffix}`);
          if (issue.customerNote) {
            lines.push(`  Note: ${issue.customerNote}`);
          }
        }
      }
    }
  }

  if (footer) {
    lines.push("");
    lines.push("---");
    lines.push("");
    lines.push(footer);
  }

  return lines.join("\n");
}

const CATEGORY_BADGE_COLORS: Record<string, { bg: string; fg: string }> = {
  breaking: { bg: "#FFEBE6", fg: "#BF2600" },
  feature: { bg: "#DEEBFF", fg: "#0747A6" },
  improvement: { bg: "#E3FCEF", fg: "#006644" },
  fix: { bg: "#FFF0B3", fg: "#7F5F01" },
};

function formatHtml(
  groups: SectionGroup[],
  title: string,
  formattedDate: string,
  intro: string,
  footer: string,
  statsLine: string | null,
  audience: AudienceMode
): string {
  const parts: string[] = [];
  parts.push(
    `<article class="cn-release-notes" style="font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#172B4D;max-width:760px;line-height:1.6;">`
  );
  parts.push(
    `  <header style="border-bottom:1px solid #DFE1E6;padding-bottom:16px;margin-bottom:20px;">`
  );
  parts.push(
    `    <h1 style="margin:0 0 6px;font-size:24px;color:#172B4D;">${escapeHtml(title)}</h1>`
  );
  parts.push(
    `    <p style="margin:0;font-size:13px;color:#626F86;">Released on ${escapeHtml(formattedDate)}</p>`
  );
  if (statsLine) {
    parts.push(
      `    <div style="margin-top:12px;padding:8px 12px;background:#F4F5F7;border:1px solid #DFE1E6;border-radius:4px;font-size:13px;color:#44546F;">${escapeHtml(statsLine)}</div>`
    );
  }
  if (intro) {
    parts.push(
      `    <p style="margin:12px 0 0;font-size:14.5px;color:#44546F;">${escapeHtml(intro)}</p>`
    );
  }
  parts.push(`  </header>`);

  if (groups.length === 0) {
    parts.push(
      `  <p style="color:#626F86;font-style:italic;">No release-eligible issues selected for this version.</p>`
    );
  } else {
    for (const group of groups) {
      const colors = CATEGORY_BADGE_COLORS[group.id] ?? {
        bg: "#F4F5F7",
        fg: "#172B4D",
      };
      parts.push(`  <section style="margin-bottom:22px;">`);
      parts.push(
        `    <h2 style="margin:0 0 10px;font-size:15px;display:inline-block;padding:3px 10px;border-radius:999px;background:${colors.bg};color:${colors.fg};">${escapeHtml(group.title)}</h2>`
      );
      parts.push(`    <ul style="margin:6px 0 0;padding-left:20px;">`);
      for (const issue of group.items) {
        if (audience === "customer") {
          const noteHtml = issue.customerNote
            ? `<div style="font-size:13px;color:#44546F;margin-top:2px;">${escapeHtml(issue.customerNote)}</div>`
            : "";
          parts.push(
            `      <li style="margin-bottom:8px;"><strong>${escapeHtml(issue.effectiveSummary)}</strong>${noteHtml}</li>`
          );
        } else {
          const meta = internalMetaParts(issue);
          const metaHtml =
            meta.length > 0
              ? ` <span style="font-size:12.5px;color:#626F86;">(${escapeHtml(meta.join(" · "))})</span>`
              : "";
          const noteHtml = issue.customerNote
            ? `<div style="font-size:13px;color:#44546F;margin-top:2px;">${escapeHtml(issue.customerNote)}</div>`
            : "";
          parts.push(
            `      <li style="margin-bottom:8px;"><code style="background:#F4F5F7;padding:1px 5px;border-radius:3px;font-size:12px;">${escapeHtml(issue.key)}</code> <strong>${escapeHtml(issue.effectiveSummary)}</strong>${metaHtml}${noteHtml}</li>`
          );
        }
      }
      parts.push(`    </ul>`);
      parts.push(`  </section>`);
    }
  }

  if (footer) {
    parts.push(
      `  <footer style="border-top:1px solid #DFE1E6;padding-top:14px;margin-top:24px;font-size:13px;color:#626F86;">${escapeHtml(footer)}</footer>`
    );
  }
  parts.push(`</article>`);
  return parts.join("\n");
}

const SLACK_ICONS: Record<string, string> = {
  breaking: ":rotating_light:",
  feature: ":sparkles:",
  improvement: ":rocket:",
  fix: ":wrench:",
};

function formatSlack(
  groups: SectionGroup[],
  title: string,
  formattedDate: string,
  intro: string,
  footer: string,
  statsLine: string | null,
  audience: AudienceMode
): string {
  const lines: string[] = [];
  lines.push(`*${escapeSlackMrkdwn(title)}*`);
  lines.push(`_Released on ${escapeSlackMrkdwn(formattedDate)}_`);
  if (statsLine) {
    lines.push(`> ${escapeSlackMrkdwn(statsLine)}`);
  }
  if (intro) {
    lines.push("");
    lines.push(escapeSlackMrkdwn(intro));
  }

  if (groups.length === 0) {
    lines.push("");
    lines.push("_No release-eligible issues selected for this version._");
  } else {
    for (const group of groups) {
      const icon = SLACK_ICONS[group.id] ?? ":package:";
      lines.push("");
      lines.push(`${icon} *${escapeSlackMrkdwn(group.title)}*`);
      for (const issue of group.items) {
        if (audience === "customer") {
          lines.push(`• ${escapeSlackMrkdwn(issue.effectiveSummary)}`);
          if (issue.customerNote) {
            lines.push(`   _${escapeSlackMrkdwn(issue.customerNote)}_`);
          }
        } else {
          const meta = internalMetaParts(issue);
          const suffix =
            meta.length > 0 ? ` _(${escapeSlackMrkdwn(meta.join(" | "))})_` : "";
          lines.push(
            `• ` +
              `\`${escapeSlackMrkdwn(issue.key)}\` ${escapeSlackMrkdwn(issue.effectiveSummary)}${suffix}`
          );
          if (issue.customerNote) {
            lines.push(`   _${escapeSlackMrkdwn(issue.customerNote)}_`);
          }
        }
      }
    }
  }

  if (footer) {
    lines.push("");
    lines.push(`_${escapeSlackMrkdwn(footer)}_`);
  }
  return lines.join("\n");
}

const CONFLUENCE_STATUS_COLOR: Record<string, string> = {
  breaking: "Red",
  feature: "Blue",
  improvement: "Green",
  fix: "Yellow",
};

function formatConfluence(
  groups: SectionGroup[],
  title: string,
  formattedDate: string,
  intro: string,
  footer: string,
  statsLine: string | null,
  audience: AudienceMode
): string {
  const parts: string[] = [];
  parts.push(`<h1>${escapeXml(title)}</h1>`);
  parts.push(`<p><em>Released on ${escapeXml(formattedDate)}</em></p>`);
  if (statsLine) {
    parts.push(
      `<ac:structured-macro ac:name="info"><ac:rich-text-body><p>${escapeXml(statsLine)}</p></ac:rich-text-body></ac:structured-macro>`
    );
  }
  if (intro) {
    parts.push(`<p>${escapeXml(intro)}</p>`);
  }

  if (groups.length === 0) {
    parts.push(`<p><em>No release-eligible issues selected for this version.</em></p>`);
  } else {
    for (const group of groups) {
      const color = CONFLUENCE_STATUS_COLOR[group.id] ?? "Grey";
      parts.push(
        `<h2><ac:structured-macro ac:name="status"><ac:parameter ac:name="colour">${color}</ac:parameter><ac:parameter ac:name="title">${escapeXml(group.title)}</ac:parameter></ac:structured-macro></h2>`
      );
      parts.push(`<ul>`);
      for (const issue of group.items) {
        if (audience === "customer") {
          const note = issue.customerNote
            ? `<br/><span>${escapeXml(issue.customerNote)}</span>`
            : "";
          parts.push(
            `  <li><strong>${escapeXml(issue.effectiveSummary)}</strong>${note}</li>`
          );
        } else {
          const meta = internalMetaParts(issue);
          const metaText =
            meta.length > 0 ? ` <em>(${escapeXml(meta.join(" · "))})</em>` : "";
          const note = issue.customerNote
            ? `<br/><span>${escapeXml(issue.customerNote)}</span>`
            : "";
          parts.push(
            `  <li><code>${escapeXml(issue.key)}</code> <strong>${escapeXml(issue.effectiveSummary)}</strong>${metaText}${note}</li>`
          );
        }
      }
      parts.push(`</ul>`);
    }
  }

  if (footer) {
    parts.push(`<hr/>`);
    parts.push(`<p><em>${escapeXml(footer)}</em></p>`);
  }
  return parts.join("\n");
}

export function formatReleaseNotes(
  issues: CategorizedIssue[],
  meta: ReleaseMetadata,
  options: FormatOptions
): string {
  const included = issues.filter((i) => !i.isExcluded && i.category !== "excluded");
  const stats = computeReleaseStats(issues);
  const formattedDate = formatReleaseDate(meta.releaseDate, options.template.dateFormat);
  const title = interpolate(options.template.headerTitle, meta, formattedDate);
  const intro = interpolate(options.template.introText, meta, formattedDate);
  const footer = interpolate(options.template.footerText, meta, formattedDate);

  const statsLine = options.template.includeStatsBanner
    ? options.audience === "customer"
      ? `${stats.includedIssues} updates shipped · ${stats.featureCount} new features · ${stats.improvementCount} improvements · ${stats.fixCount} bug fixes` +
        (stats.breakingCount > 0 ? ` · ${stats.breakingCount} breaking changes` : "")
      : `${stats.includedIssues} included (${stats.excludedIssues} internal excluded) · ${stats.totalStoryPoints} story pts · ${stats.coveragePercent}% customer-ready`
    : null;

  const groups = groupIssues(included, options.template);

  switch (options.format) {
    case "markdown":
      return formatMarkdown(
        groups,
        title,
        formattedDate,
        intro,
        footer,
        statsLine,
        options.audience
      );
    case "html":
      return formatHtml(
        groups,
        title,
        formattedDate,
        intro,
        footer,
        statsLine,
        options.audience
      );
    case "slack":
      return formatSlack(
        groups,
        title,
        formattedDate,
        intro,
        footer,
        statsLine,
        options.audience
      );
    case "confluence":
      return formatConfluence(
        groups,
        title,
        formattedDate,
        intro,
        footer,
        statsLine,
        options.audience
      );
  }
}
