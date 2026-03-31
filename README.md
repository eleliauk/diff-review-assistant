# Diff Review Assistant

基于 `diff` 文件的智能代码审查工具，输出结构化 Markdown 报告，覆盖：

- 性能优化检测
- 安全风险检测
- 代码质量/可维护性检测
- 可选大模型增强分析（LLM）

## 功能特性

- 支持解析 unified diff（按 file + hunk 分析）
- 规则引擎提供确定性告警（performance/security/quality）
- 支持多引擎模式：`hybrid` / `llm-only` / `rule-only`
- 输出按严重级别分组：`CRITICAL / HIGH / MEDIUM / LOW`
- 内置性能优化 Skill：`.cursor/skills/perf-review`

## 项目结构

```text
diff-review-assistant/
├── src/
│   ├── cli.ts
│   ├── core/
│   │   ├── diffParser.ts
│   │   ├── reviewer.ts
│   │   └── types.ts
│   ├── engines/
│   │   ├── ruleEngine.ts
│   │   ├── perfRules.ts
│   │   ├── securityRules.ts
│   │   ├── qualityRules.ts
│   │   └── llmEngine.ts
│   └── report/
│       └── markdownReporter.ts
├── samples/
│   ├── perf-security-quality.diff
│   └── review-report.md
└── .cursor/skills/perf-review/
    ├── SKILL.md
    └── references/perf-checklist.md
```

## 环境要求

- Node.js 18+
- npm 9+

## 安装

```bash
npm install
```

## 常用命令

```bash
# 编译
npm run build

# 运行 review 命令
npm run review -- -i <diff文件路径> -o <输出md路径>
```

示例：

```bash
npm run review -- -i samples/perf-security-quality.diff -o samples/review-report.md --llm off
```

## CLI 参数

`review` 子命令参数：

- `-i, --input <path>`：diff 文件路径（必填）
- `-o, --output <path>`：Markdown 报告输出路径（默认 `review-report.md`）
- `--llm <mode>`：LLM 模式（`auto | on | off`，默认 `auto`）
- `--engine <mode>`：引擎模式（`hybrid | llm-only | rule-only`，默认 `hybrid`）
- `--model <name>`：覆盖默认模型名

## LLM 配置

当前代码通过 `process.env` 读取 LLM 配置，不会自动加载 `.env` 文件。
因此请先在运行命令前导出环境变量，或使用一次性注入方式。

### 方式 1：导出环境变量

```bash
export OPENAI_API_KEY="your_api_key"
export OPENAI_MODEL="openai/gpt-5.4"
export OPENAI_API_URL="https://api.openai.com/v1/responses"
```

### 方式 2：单命令注入

```bash
OPENAI_API_KEY="your_api_key" OPENAI_MODEL="openai/gpt-5.4" npm run review -- -i samples/perf-security-quality.diff -o review-llm.md --llm on
```

注意：

- `--llm auto`：有 `OPENAI_API_KEY` 时启用 LLM，否则只跑规则引擎
- `--llm on`：强制启用 LLM；若没有 `OPENAI_API_KEY` 会报错退出
- `--llm off`：禁用 LLM，仅规则检测
- `--engine llm-only`：只输出 LLM 结果，不合并规则结果
- `--engine rule-only`：只输出规则结果，不调用 LLM
- `--engine hybrid`：规则 + LLM 合并（默认）
- 当 `--llm on` 或 `--engine llm-only` 时，LLM 请求失败会直接报错，不再回退规则结果

## 输出报告说明

报告示例见：`samples/review-report.md`

报告包含：

- 总问题数与分类统计
- 按严重级别分组
- 每个问题的类别、文件、证据、建议、置信度、来源（rule/llm）

## Skill 使用

项目内性能优化 Skill 路径：

- `.cursor/skills/perf-review/SKILL.md`

该 Skill 会在性能相关请求场景下触发，例如：

- “帮我做性能优化 review”
- “分析这个 diff 的性能问题”
- “找一下慢路径和循环热点”

## 常见问题

- `ENOENT: no such file or directory`
  - 通常是输入 diff 路径写错。若当前目录已经是项目根，输入建议写 `samples/xxx.diff`，不要重复前缀。

- `LLM 模式已强制开启，但未检测到 OPENAI_API_KEY`
  - 说明当前 shell 进程里没有该环境变量。请先 `export OPENAI_API_KEY=...` 再执行。

- 报告里只有规则结果，没有 LLM 结果
  - 可能是 `--llm off`，或 `--llm auto` 但没有读到 `OPENAI_API_KEY`，或接口请求失败后回退到规则引擎。

