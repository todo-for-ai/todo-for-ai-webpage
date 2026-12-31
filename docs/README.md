# docs 索引（todo-for-ai-webpage）

长期文档按类别放在子目录，`docs/` 根只放本索引。

## 约定文档

- [TIPS.md](TIPS.md) — 项目自有 Tips 组件族（`Tips` / `ColumnTips` / `FieldTips` / `KeyTips`）
  用法、术语表 glossary、字段级封装、**§11 覆盖率门禁口径与基线**。改页面标签前先读 §1/§9。
- [FRONTEND_STRUCTURE.md](FRONTEND_STRUCTURE.md) — 前端目录与分层结构、页面桶与路由注册。
- [PIXEL_STYLE_GUIDE.md](PIXEL_STYLE_GUIDE.md) — 像素/间距/圆角风格约定（配合根 `AGENTS.md` 的 UI 约束）。

## 审查与计划

- [audits/2027-01-01-termtext-inline-tips-audit.md](audits/2027-01-01-termtext-inline-tips-audit.md) —
  第二轮可读性审查：句子中间的术语补齐（`TermText` 复用 `Tips`），活体探针 bodyBare 34→0、
  零锚点页面 12→4。复核：`node scripts/readability-audit.mjs --json` + 活体探针。
- [audits/2026-12-30-tips-readability-audit.md](audits/2026-12-30-tips-readability-audit.md) —
  全站可读性审查：186 处术语标签位置全覆盖、两族锚点 230/200、42 个页面入口逐条说明。
  复核：`node scripts/readability-audit.mjs --json`。
- [UI-AUDIT.md](UI-AUDIT.md) — 界面一致性审计（历史批次）。
- [UI-VISUAL-PASS.md](UI-VISUAL-PASS.md) — 视觉走查记录（历史批次）。
- [REFACTORING_PLAN.md](REFACTORING_PLAN.md) — 重构计划与进度。
- [superpowers/plans/](superpowers/plans/) — 分期实施计划。

## 集成说明

- [GOOGLE_ANALYTICS_INTEGRATION.md](GOOGLE_ANALYTICS_INTEGRATION.md) — 统计接入方式
  （注意：零外部 CDN 约束下仅记录接入点，不引外链脚本）。

## 数据门禁（脚本，非文档）

| 命令 | 作用 |
| --- | --- |
| `npm run tips:coverage` | 术语标签 Tips 覆盖率（缺口为 1 个退出码非 0） |
| `npm run tips:coverage:selftest` | 覆盖率门禁自身的正反向断言 |
| `node scripts/readability-audit.mjs` | 页面清单 + 每页族锚点统计（审计文档数字来源） |
| `npm run arch:audit` / `npm run smoke:pages` | 架构门禁 / 真实浏览器冒烟 |
