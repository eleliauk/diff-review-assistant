import { ReviewContext, ReviewIssue, ReviewOptions } from "./types.js";
import { runRuleEngine } from "../engines/ruleEngine.js";
import { runLlmEngine } from "../engines/llmEngine.js";

function dedupeIssues(issues: ReviewIssue[]): ReviewIssue[] {
  const seen = new Set<string>();
  const result: ReviewIssue[] = [];

  for (const issue of issues) {
    const key = `${issue.category}|${issue.filePath}|${issue.title}|${issue.evidence}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push(issue);
  }

  return result;
}

export async function reviewDiff(
  ctx: ReviewContext,
  options: ReviewOptions = {},
): Promise<ReviewIssue[]> {
  const ruleIssues = runRuleEngine(ctx);
  const llmMode = options.llmMode ?? "auto";
  const hasApiKey = Boolean(process.env.OPENAI_API_KEY);
  const shouldRunLlm = llmMode === "on" || (llmMode === "auto" && hasApiKey);

  const llmIssues = shouldRunLlm
    ? await runLlmEngine(ctx, {
        model: options.llmModel,
      })
    : [];

  if (llmMode === "on" && !hasApiKey) {
    throw new Error("LLM 模式已强制开启，但未检测到 OPENAI_API_KEY。");
  }

  return dedupeIssues([...ruleIssues, ...llmIssues]);
}
