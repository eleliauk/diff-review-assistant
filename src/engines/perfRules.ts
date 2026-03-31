import { ReviewContext, ReviewIssue } from "../core/types.js";

function makeId(file: string, idx: number): string {
  return `perf-${file}-${idx}`.replace(/[^a-zA-Z0-9-_]/g, "_");
}

export function runPerformanceRules(ctx: ReviewContext): ReviewIssue[] {
  const issues: ReviewIssue[] = [];
  let idx = 0;

  for (const file of ctx.files) {
    for (const hunk of file.hunks) {
      for (const line of hunk.lines) {
        if (line.type !== "add") {
          continue;
        }
        const code = line.content.trim();

        if (/for\s*\(.*\)\s*\{/.test(code) && /await\s+/.test(code)) {
          issues.push({
            id: makeId(file.newPath, idx++),
            category: "performance",
            severity: "high",
            title: "循环中串行 await 可能导致性能瓶颈",
            summary: "检测到在循环体中直接 await，容易把并发任务串行化。",
            evidence: code,
            filePath: file.newPath,
            suggestion:
              "评估是否可改为批量并发（如 Promise.all）或并发池控制，以降低总耗时。",
            confidence: 0.84,
            source: "rule",
          });
        }

        if (/JSON\.stringify\(.+\)/.test(code) && /console\.(log|info|debug)/.test(code)) {
          issues.push({
            id: makeId(file.newPath, idx++),
            category: "performance",
            severity: "medium",
            title: "高频日志中存在序列化开销",
            summary: "日志打印包含 JSON.stringify，可能在热路径产生额外 CPU 开销。",
            evidence: code,
            filePath: file.newPath,
            suggestion: "考虑按级别采样日志，或在 debug 模式下再进行序列化。",
            confidence: 0.74,
            source: "rule",
          });
        }

        if (/new\s+RegExp\(/.test(code)) {
          issues.push({
            id: makeId(file.newPath, idx++),
            category: "performance",
            severity: "low",
            title: "可能重复创建正则对象",
            summary: "检测到在新增代码中创建 RegExp，若位于高频路径可考虑复用。",
            evidence: code,
            filePath: file.newPath,
            suggestion: "将稳定正则提取到函数外常量，避免重复实例化。",
            confidence: 0.61,
            source: "rule",
          });
        }
      }
    }
  }

  return issues;
}
