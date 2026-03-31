---
name: perf-review
description: Analyze code diffs for performance risks and optimization opportunities. Use when the user asks for performance optimization, performance code review, slow path diagnosis, loop hotspots, memory overhead reduction, throughput or latency improvements, or asks to review a diff for performance.
---

# Performance Diff Review

## Workflow
1. Read the provided diff file or diff block and focus on added/modified lines.
2. Run performance checks for common hotspots:
   - `await` inside loops
   - repeated heavy serialization or parsing on hot paths
   - repeated object/regexp allocation in loops
   - redundant I/O or duplicated remote calls
   - expensive logging in high-frequency code
3. Assign severity:
   - `high`: clearly harmful on hot path or request path
   - `medium`: likely overhead that can accumulate
   - `low`: minor inefficiency or style-level performance issue
4. Output actionable suggestions with concrete refactoring direction.

## Output Template
Use this structure:

```markdown
# Performance Review

## Findings
### [Severity] [Title]
- File: `path/to/file`
- Evidence: `changed line`
- Impact: one-sentence performance impact
- Suggestion: concrete optimization path
```

## Constraints
- Do not report speculative issues without code evidence from the diff.
- Prefer fixes that keep behavior unchanged.
- If no issue found, explicitly state no performance issues were detected in changed lines.
