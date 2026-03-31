import { ReviewContext, ReviewIssue, Category, Severity } from "../core/types.js";

interface LlmOptions {
  apiKey?: string;
  model?: string;
  timeoutMs?: number;
  strict?: boolean;
}

type RawIssue = Omit<ReviewIssue, "id" | "source">;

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

function isChatCompletionsUrl(url: string): boolean {
  return /\/chat\/completions\/?$/.test(url);
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function requestWithRetry(
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response | null> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetchWithTimeout(url, init, timeoutMs);
      if (response.ok) {
        return response;
      }
      if (response.status >= 500 || response.status === 429) {
        continue;
      }
      return response;
    } catch {
      if (attempt === 1) {
        return null;
      }
    }
  }
  return null;
}

function buildResponseApiBody(model: string, prompt: string): object {
  return {
    model,
    input: [
      {
        role: "system",
        content: "你是资深代码审查工程师，擅长性能/安全/可维护性分析。",
      },
      { role: "user", content: prompt },
    ],
    temperature: 0.1,
    text: {
      format: {
        type: "json_schema",
        name: "review_issues",
        strict: true,
        schema: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            properties: {
              category: { type: "string", enum: ["performance", "security", "quality"] },
              severity: { type: "string", enum: ["critical", "high", "medium", "low"] },
              title: { type: "string" },
              summary: { type: "string" },
              evidence: { type: "string" },
              filePath: { type: "string" },
              suggestion: { type: "string" },
              confidence: { type: "number", minimum: 0, maximum: 1 },
            },
            required: [
              "category",
              "severity",
              "title",
              "summary",
              "evidence",
              "filePath",
              "suggestion",
              "confidence",
            ],
          },
        },
      },
    },
  };
}

function buildChatCompletionsBody(model: string, prompt: string): object {
  return {
    model,
    temperature: 0.1,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content:
          "你是资深代码审查工程师。只返回 JSON 对象，格式为 {\"issues\": [...]}，不得输出额外文本。",
      },
      {
        role: "user",
        content:
          `${prompt}\n请严格输出 JSON 对象，字段是 issues，值为数组，数组元素字段为 category,severity,title,summary,evidence,filePath,suggestion,confidence。`,
      },
    ],
  };
}

function extractChatContent(data: unknown): string {
  if (typeof data !== "object" || data === null) {
    return "";
  }
  const maybe = data as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return maybe.choices?.[0]?.message?.content ?? "";
}

function parseChatIssues(raw: string): RawIssue[] {
  const normalized = raw.trim().replace(/^```json/, "").replace(/```$/, "");
  const parsed = JSON.parse(normalized) as { issues?: RawIssue[] };
  if (Array.isArray(parsed)) {
    return parsed as RawIssue[];
  }
  if (!parsed || !Array.isArray(parsed.issues)) {
    return [];
  }
  return parsed.issues;
}

export async function runLlmEngine(
  ctx: ReviewContext,
  options: LlmOptions = {},
): Promise<ReviewIssue[]> {
  const strict = options.strict ?? false;
  const apiKey = options.apiKey ?? process.env.OPENAI_API_KEY;
  if (!apiKey) {
    if (strict) {
      throw new Error("未检测到 OPENAI_API_KEY。");
    }
    return [];
  }

  const model = options.model ?? process.env.OPENAI_MODEL ?? "gpt-4.1-mini";
  const prompt = buildPrompt(ctx);
  const timeoutMs = options.timeoutMs ?? 20_000;
  const url = process.env.OPENAI_API_URL ?? "https://api.openai.com/v1/responses";
  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${apiKey}`,
  };
  const usingChatApi = isChatCompletionsUrl(url);
  const body = usingChatApi
    ? buildChatCompletionsBody(model, prompt)
    : buildResponseApiBody(model, prompt);
  const response = await requestWithRetry(
    url,
    {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    },
    timeoutMs,
  );

  if (!response) {
    if (strict) {
      throw new Error("LLM 请求失败：网络错误或超时。");
    }
    return [];
  }

  if (!response.ok) {
    if (strict) {
      throw new Error(`LLM 请求失败：HTTP ${response.status}`);
    }
    return [];
  }

  const data = (await response.json()) as unknown;
  const output = usingChatApi ? extractChatContent(data) || "{}" : extractOutputText(data) || "[]";

  try {
    const parsed = usingChatApi ? parseChatIssues(output) : tryParseIssues(output);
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
    if (strict) {
      throw new Error("LLM 返回内容解析失败。");
    }
    return [];
  }
}
