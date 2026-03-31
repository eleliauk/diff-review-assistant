export type Severity = "critical" | "high" | "medium" | "low";
export type Category = "performance" | "security" | "quality";

export interface DiffLine {
  type: "add" | "delete" | "context";
  lineNumberOld: number | null;
  lineNumberNew: number | null;
  content: string;
}

export interface DiffHunk {
  header: string;
  oldStart: number;
  oldLines: number;
  newStart: number;
  newLines: number;
  lines: DiffLine[];
}

export interface FileDiff {
  oldPath: string;
  newPath: string;
  hunks: DiffHunk[];
}

export interface ReviewIssue {
  id: string;
  category: Category;
  severity: Severity;
  title: string;
  summary: string;
  evidence: string;
  filePath: string;
  suggestion: string;
  confidence: number;
  source: "rule" | "llm";
}

export interface ReviewContext {
  files: FileDiff[];
}

export interface ReviewOptions {
  llmMode?: "auto" | "on" | "off";
  llmModel?: string;
  engineMode?: "hybrid" | "llm-only" | "rule-only";
}
