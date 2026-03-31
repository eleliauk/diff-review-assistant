# Diff 审查报告

- 总问题数: 6
- 分类统计: performance=2, security=2, quality=2

## CRITICAL (0)

- 无

## HIGH (2)

### 可能存在 XSS 注入面
- 类别: security
- 文件: `src/service.ts`
- 来源: rule
- 置信度: 0.89
- 摘要: 检测到直接写入 innerHTML，需确认输入已严格净化。
- 证据: `el.innerHTML = html;`
- 建议: 优先使用 textContent 或可信模板渲染，并加入输入净化。

### 疑似 SQL 注入风险
- 类别: security
- 文件: `src/query.ts`
- 来源: rule
- 置信度: 0.83
- 摘要: SQL 字符串出现模板插值，可能拼接用户输入。
- 证据: `const sql = `SELECT * FROM users WHERE id = ${id}`;`
- 建议: 改为参数化查询，禁止拼接原始输入到 SQL 字符串。

## MEDIUM (1)

### 高频日志中存在序列化开销
- 类别: performance
- 文件: `src/service.ts`
- 来源: rule
- 置信度: 0.74
- 摘要: 日志打印包含 JSON.stringify，可能在热路径产生额外 CPU 开销。
- 证据: `console.log(JSON.stringify(item));`
- 建议: 考虑按级别采样日志，或在 debug 模式下再进行序列化。

## LOW (3)

### 可能重复创建正则对象
- 类别: performance
- 文件: `src/service.ts`
- 来源: rule
- 置信度: 0.61
- 摘要: 检测到在新增代码中创建 RegExp，若位于高频路径可考虑复用。
- 证据: `const r = new RegExp(item.key);`
- 建议: 将稳定正则提取到函数外常量，避免重复实例化。

### 调试日志未清理
- 类别: quality
- 文件: `src/service.ts`
- 来源: rule
- 置信度: 0.77
- 摘要: 检测到 console 调试语句，可能污染生产日志。
- 证据: `console.log(JSON.stringify(item));`
- 建议: 改为标准日志组件并受环境变量控制，或在提交前移除。

### 遗留 TODO/FIXME
- 类别: quality
- 文件: `src/service.ts`
- 来源: rule
- 置信度: 0.71
- 摘要: 新增代码包含 TODO/FIXME，建议补充追踪信息或落地改造。
- 证据: `// TODO improve this`
- 建议: 补充 issue 编号、截止计划，或在本次提交中完成修复。
