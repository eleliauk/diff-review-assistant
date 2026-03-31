import { ReviewContext, ReviewIssue, Category, Severity } from "../core/types.js";

interface LlmOptions {
  apiKey?: string;
  model?: string;
  timeoutMs?: number;
}

function buildPrompt(ctx: ReviewContext): string {
  const payload = {
    files: ctx.files.map((f) => ({
      path: f.newPath,
      hunks: f.hunks.map((h) => ({
        header: h.header,
        added: h.lines.filter((l) => l.type === "add").map((l) => l.content),
      })),
    })),
  };

  return [
    "你是代码审查助手。请基于下面 diff 仅输出 JSON 数组，不要输出额外文本。",
    "每一项字段必须是: category(performance/security/quality), severity(critical/high/medium/low), title, summary, evidence, filePath, suggestion, confidence(0-1).",
    "只报告明确风险和可执行建议。",
    JSON.stringify(payload),
  ].join("\n");
}

function tryParseIssues(raw: string): Omit<ReviewIssue, "id" | "source">[] {
  const normalized = raw.trim().replace(/^```json/, "").replace(/```$/, "");
  const parsed = JSON.parse(normalized);
  if (!Array.isArray(parsed)) {
    return [];
  }
  return parsed;
}

function extractOutputText(data: unknown): string {
  if (typeof data !== "object" || data === null) {
    return "";
  }
  const maybe = data as {
    output_text?: string;
    output?: Array<{ content?: Array<{ text?: string }> }>;
  };
  if (typeof maybe.output_text === "string" && maybe.output_text.trim()) {
    return maybe.output_text;
  }
  const chunks =
    maybe.output
      ?.flatMap((item) => item.content ?? [])
      .map((content) => content.text ?? "")
      .filter(Boolean) ?? [];
  return chunks.join("\n");
}

function normalizeCategory(value: string): Category {
  if (value === "security" || value === "quality") {
    return value;
  }
  return "performance";
}

function normalizeSeverity(value: string): Severity {
  if (value === "critical" || value === "high" || value === "medium" || value === "low") {
    return value;
  }
  return "medium";
}

export async function runLlmEngine(
  ctx: ReviewContext,
  options: LlmOptions = {},
): Promise<ReviewIssue[]> {
  const apiKey = options.apiKey ?? process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return [];
  }

  const model = options.model ?? process.env.OPENAI_MODEL ?? "gpt-4.1-mini";
  const prompt = buildPrompt(ctx);
  const timeoutMs = options.timeoutMs ?? 20_000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(process.env.OPENAI_API_URL ?? "https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        input: [
          {
            role: "system",
            content: "你是资深代码审查工程师，擅长性能/安全/可维护性分析。",
          },
          { role: "user", content: prompt },
        ],
        temperature: 0.1,
      }),
      signal: controller.signal,
    });
  } catch {
    clearTimeout(timer);
    return [];
  }
  clearTimeout(timer);

  if (!response.ok) {
    return [];
  }

  const data = (await response.json()) as unknown;
  const output = extractOutputText(data) || "[]";

  try {
    const parsed = tryParseIssues(output);
    return parsed.map((item, index) => ({
      id: `llm-${index}`,
      category: normalizeCategory(String(item.category ?? "")),
      severity: normalizeSeverity(String(item.severity ?? "")),
      title: String(item.title ?? "LLM 识别到潜在问题"),
      summary: String(item.summary ?? "建议进一步检查该变更。"),
      evidence: String(item.evidence ?? ""),
      filePath: String(item.filePath ?? "unknown"),
      suggestion: String(item.suggestion ?? "补充基准测试并评估风险。"),
      confidence: Math.max(0, Math.min(1, Number(item.confidence ?? 0.6))),
      source: "llm",
    }));
  } catch {
    return [];
  }
}
