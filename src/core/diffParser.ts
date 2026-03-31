import { FileDiff, DiffHunk, DiffLine } from "./types.js";

const HUNK_RE = /^@@\s-\s?(\d+)(?:,(\d+))?\s\+(\d+)(?:,(\d+))?\s@@/;

export function parseUnifiedDiff(input: string): FileDiff[] {
  const lines = input.split(/\r?\n/);
  const files: FileDiff[] = [];

  let currentFile: FileDiff | null = null;
  let currentHunk: DiffHunk | null = null;
  let oldLine = 0;
  let newLine = 0;

  const pushHunk = () => {
    if (currentFile && currentHunk) {
      currentFile.hunks.push(currentHunk);
      currentHunk = null;
    }
  };

  const pushFile = () => {
    if (currentFile) {
      pushHunk();
      files.push(currentFile);
      currentFile = null;
    }
  };

  for (const line of lines) {
    if (line.startsWith("diff --git ")) {
      pushFile();
      currentFile = { oldPath: "", newPath: "", hunks: [] };
      continue;
    }

    if (!currentFile) {
      continue;
    }

    if (line.startsWith("--- ")) {
      currentFile.oldPath = line.slice(4).replace(/^a\//, "");
      continue;
    }

    if (line.startsWith("+++ ")) {
      currentFile.newPath = line.slice(4).replace(/^b\//, "");
      continue;
    }

    const hunkMatch = line.match(HUNK_RE);
    if (hunkMatch) {
      pushHunk();
      const oldStart = Number(hunkMatch[1]);
      const oldLines = Number(hunkMatch[2] ?? "1");
      const newStart = Number(hunkMatch[3]);
      const newLines = Number(hunkMatch[4] ?? "1");
      oldLine = oldStart;
      newLine = newStart;
      currentHunk = {
        header: line,
        oldStart,
        oldLines,
        newStart,
        newLines,
        lines: [],
      };
      continue;
    }

    if (!currentHunk) {
      continue;
    }

    let parsedLine: DiffLine | null = null;
    if (line.startsWith("+")) {
      parsedLine = {
        type: "add",
        lineNumberOld: null,
        lineNumberNew: newLine,
        content: line.slice(1),
      };
      newLine += 1;
    } else if (line.startsWith("-")) {
      parsedLine = {
        type: "delete",
        lineNumberOld: oldLine,
        lineNumberNew: null,
        content: line.slice(1),
      };
      oldLine += 1;
    } else if (line.startsWith(" ")) {
      parsedLine = {
        type: "context",
        lineNumberOld: oldLine,
        lineNumberNew: newLine,
        content: line.slice(1),
      };
      oldLine += 1;
      newLine += 1;
    }

    if (parsedLine) {
      currentHunk.lines.push(parsedLine);
    }
  }

  pushFile();
  return files.filter((f) => f.hunks.length > 0);
}
