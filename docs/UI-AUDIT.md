# 视觉门禁：npm run ui:audit

> 适用仓库：todo-for-ai-webpage。2026-12-28 起生效。

## 为什么需要它

单测跑在 jsdom 里：不做真实布局，`display` / `flex-wrap` / 媒体查询全不生效。
预览皮肤/主题的 CSS 变量也只在有真实计算样式时才生效。结果是「单测全绿、
线上 390 宽横向溢出 1308px」这类问题单测永远抓不到。

`scripts/ui-audit.mjs` 用真实 Chromium 登录后逐页复核三类契约：

| 检查 | 判定 | 为什么这样判 |
| --- | --- | --- |
| 横向溢出 | `documentElement.scrollWidth ≤ innerWidth + 1px` | ±1px 容忍滚动条取整；同时收集 `pageerror` |
| 圆角 | 可见元素 `border-radius` 每角 ≤ 8px | 仓库 UI 约束；百分比（圆形头像）与「单角 ≥ 短边一半」（胶囊/圆形）属形状豁免 |
| 主按钮对比 | `.ant-btn-primary` 前景 vs 回溯到的实色背景 ≥ 4.5:1 | WCAG AA；品牌按钮也按真实计算样式算 |

违规时打印「页面 @宽度：元素 / 度量」并以退出码 1 结束，可直接接 CI。

## 用法

```bash
# 后端需可达（默认自动探测 127.0.0.1:50131 → 50111 → 50121，能拿到 guest token 即用）
npm run ui:audit          # 15 页 × 1440/390
npm run ui:audit:mobile   # 15 页 × 390（快，约 30s）

# 指定后端
node scripts/ui-audit.mjs --base=http://127.0.0.1:50111
# 或 UI_AUDIT_BASE_URL=http://127.0.0.1:50111 node scripts/ui-audit.mjs
```

只访问 `127.0.0.1`，不发外部请求。

## 页面清单

`PAGES` 与 `scripts/smoke-pages.mjs` 对齐（dashboard、agents、workflows、command-center、
client-sessions、personal-agent、personal-agent-chat、site-federation、console、
notifications、inbox、projects、organizations、kanban），另加 `tasks/1` 任务详情页。
**新增页面要同时登记到这两个脚本的清单。**

## 历史战绩

- 2026-12-28 T3：抓到 390 宽 agents 1092 / projects 819 / site-federation 719 /
  personal-agent-chat 670 / task-detail 583 的横向溢出（页头按钮组不换行、
  侧栏按内容撑宽），修复进 `src/index.css` 共享类 `.page-header-flex` /
  `.agent-chat-layout` / `.task-detail-cols`。
- 2026-12-28 T5 升级时又抓到两处主按钮对比不足：`PersonalAgentChat` 的发送/保存
  在 `#1677ff` 上白字 4.10:1 → 压深到 `#0f62d6`（5.62:1）；console「新任务」
  在管道绿 `#349439` 上白字 3.86:1 → 改用 `--mario-green-dark`（5.13:1）。

## 与其它门禁的关系

- `npm run smoke:pages`：只断言「页面能渲染、不白屏」，不查视觉契约；
- `npm run ui:audit`：查视觉契约（溢出/圆角/对比度）；
- `npx vitest run tests/unit/layout/shell.test.tsx`：jsdom 里对样式源文件做契约断言
  （如浮层 bottom 必须引用 `--px-footer-reserve`），负责「改回坏值就会红」的快速反馈。
