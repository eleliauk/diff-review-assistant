import { ReviewContext, ReviewIssue } from "../core/types.js";

function makeId(file: string, idx: number): string {
  return `qlt-${file}-${idx}`.replace(/[^a-zA-Z0-9-_]/g, "_");
}

export function runQualityRules(ctx: ReviewContext): ReviewIssue[] {
  const issues: ReviewIssue[] = [];
  let idx = 0;

  for (const file of ctx.files) {
    for (const hunk of file.hunks) {
      for (const line of hunk.lines) {
        if (line.type !== "add") {
          continue;
        }
        const code = line.content.trim();

        if (/TODO|FIXME/.test(code)) {
          issues.push({
            id: makeId(file.newPath, idx++),
            category: "quality",
            severity: "low",
            title: "遗留 TODO/FIXME",
            summary: "新增代码包含 TODO/FIXME，建议补充追踪信息或落地改造。",
            evidence: code,
            filePath: file.newPath,
            suggestion: "补充 issue 编号、截止计划，或在本次提交中完成修复。",
            confidence: 0.71,
            source: "rule",
          });
        }

        if (/console\.(log|debug)\(/.test(code)) {
          issues.push({
            id: makeId(file.newPath, idx++),
            category: "quality",
            severity: "low",
            title: "调试日志未清理",
            summary: "检测到 console 调试语句，可能污染生产日志。",
            evidence: code,
            filePath: file.newPath,
            suggestion: "改为标准日志组件并受环境变量控制，或在提交前移除。",
            confidence: 0.77,
            source: "rule",
          });
        }
      }
    }
  }

  return issues;
}
