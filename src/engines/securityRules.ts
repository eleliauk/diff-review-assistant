import { ReviewContext, ReviewIssue } from "../core/types.js";

function makeId(file: string, idx: number): string {
  return `sec-${file}-${idx}`.replace(/[^a-zA-Z0-9-_]/g, "_");
}

export function runSecurityRules(ctx: ReviewContext): ReviewIssue[] {
  const issues: ReviewIssue[] = [];
  let idx = 0;

  for (const file of ctx.files) {
    for (const hunk of file.hunks) {
      for (const line of hunk.lines) {
        if (line.type !== "add") {
          continue;
        }
        const code = line.content.trim();

        if (/eval\s*\(/.test(code) || /new Function\s*\(/.test(code)) {
          issues.push({
            id: makeId(file.newPath, idx++),
            category: "security",
            severity: "critical",
            title: "检测到动态执行代码",
            summary: "使用 eval 或 Function 构造器可能导致代码注入风险。",
            evidence: code,
            filePath: file.newPath,
            suggestion: "避免动态执行字符串代码，使用显式分支或安全解释器替代。",
            confidence: 0.96,
            source: "rule",
          });
        }

        if (/innerHTML\s*=/.test(code)) {
          issues.push({
            id: makeId(file.newPath, idx++),
            category: "security",
            severity: "high",
            title: "可能存在 XSS 注入面",
            summary: "检测到直接写入 innerHTML，需确认输入已严格净化。",
            evidence: code,
            filePath: file.newPath,
            suggestion: "优先使用 textContent 或可信模板渲染，并加入输入净化。",
            confidence: 0.89,
            source: "rule",
          });
        }

        if (/SELECT|INSERT|UPDATE|DELETE/.test(code) && /\$\{.+\}/.test(code)) {
          issues.push({
            id: makeId(file.newPath, idx++),
            category: "security",
            severity: "high",
            title: "疑似 SQL 注入风险",
            summary: "SQL 字符串出现模板插值，可能拼接用户输入。",
            evidence: code,
            filePath: file.newPath,
            suggestion: "改为参数化查询，禁止拼接原始输入到 SQL 字符串。",
            confidence: 0.83,
            source: "rule",
          });
        }
      }
    }
  }

  return issues;
}
