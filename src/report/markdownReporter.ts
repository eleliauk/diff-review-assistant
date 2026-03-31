import { ReviewIssue, Severity } from "../core/types.js";

const severityOrder: Severity[] = ["critical", "high", "medium", "low"];

export function renderMarkdownReport(issues: ReviewIssue[]): string {
  const groups = new Map<Severity, ReviewIssue[]>();
  for (const severity of severityOrder) {
    groups.set(severity, []);
  }
  for (const issue of issues) {
    groups.get(issue.severity)?.push(issue);
  }

  const lines: string[] = [];
  lines.push("# Diff 审查报告");
  lines.push("");
  lines.push(`- 总问题数: ${issues.length}`);
  lines.push(
    `- 分类统计: performance=${issues.filter((i) => i.category === "performance").length}, security=${issues.filter((i) => i.category === "security").length}, quality=${issues.filter((i) => i.category === "quality").length}`,
  );
  lines.push("");

  for (const sev of severityOrder) {
    const bucket = groups.get(sev) ?? [];
    lines.push(`## ${sev.toUpperCase()} (${bucket.length})`);
    lines.push("");
    if (bucket.length === 0) {
      lines.push("- 无");
      lines.push("");
      continue;
    }

    for (const issue of bucket) {
      lines.push(`### ${issue.title}`);
      lines.push(`- 类别: ${issue.category}`);
      lines.push(`- 文件: \`${issue.filePath}\``);
      lines.push(`- 来源: ${issue.source}`);
      lines.push(`- 置信度: ${issue.confidence.toFixed(2)}`);
      lines.push(`- 摘要: ${issue.summary}`);
      lines.push(`- 证据: \`${issue.evidence}\``);
      lines.push(`- 建议: ${issue.suggestion}`);
      lines.push("");
    }
  }

  return lines.join("\n");
}
