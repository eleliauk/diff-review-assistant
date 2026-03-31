#!/usr/bin/env node
import "dotenv/config";
import { Command } from "commander";
import { readFile, writeFile } from "node:fs/promises";
import { parseUnifiedDiff } from "./core/diffParser.js";
import { reviewDiff } from "./core/reviewer.js";
import { renderMarkdownReport } from "./report/markdownReporter.js";

const program = new Command();

program.name("diff-review").description("Diff based smart code review assistant");

program
  .command("review")
  .requiredOption("-i, --input <path>", "diff file path")
  .option("-o, --output <path>", "markdown output path", "review-report.md")
  .option("--llm <mode>", "LLM mode: auto | on | off", "auto")
  .option("--engine <mode>", "Engine mode: hybrid | llm-only | rule-only", "hybrid")
  .option("--model <name>", "LLM model override")
  .action(
    async (options: {
      input: string;
      output: string;
      llm: "auto" | "on" | "off";
      engine: "hybrid" | "llm-only" | "rule-only";
      model?: string;
    }) => {
      if (!["auto", "on", "off"].includes(options.llm)) {
        throw new Error("--llm 仅支持 auto | on | off");
      }
      if (!["hybrid", "llm-only", "rule-only"].includes(options.engine)) {
        throw new Error("--engine 仅支持 hybrid | llm-only | rule-only");
      }

    const diffText = await readFile(options.input, "utf8");
    const files = parseUnifiedDiff(diffText);
    if (files.length === 0) {
      throw new Error("无法解析有效 diff 或 diff 为空。");
    }

      const issues = await reviewDiff(
        { files },
        {
          llmMode: options.llm,
          engineMode: options.engine,
          llmModel: options.model,
        },
      );
    const report = renderMarkdownReport(issues);
    await writeFile(options.output, report, "utf8");
    process.stdout.write(`Review completed: ${options.output}\n`);
    },
  );

program.parseAsync(process.argv).catch((err: unknown) => {
  const message = err instanceof Error ? err.message : "Unknown error";
  process.stderr.write(`Error: ${message}\n`);
  process.exit(1);
});
