# 全页面族视觉复核（2026-12-28）

> 适用仓库：todo-for-ai-webpage。本轮 `feat/ui-tokens` 分支的验收记录。

## 结论

真实 Chromium（`chromium-1260`）在 1440 与 390 两个断点逐页复核，**15 页 × 2 断点**：

| 门禁 | 命令 | 结果 |
| --- | --- | --- |
| 渲染不白屏 | `npm run smoke:pages` | 14 页全部 ok（无 pageerror，节点数 175~1708） |
| 视觉契约 | `npm run ui:audit` | 15 页 × 2 断点：无横向溢出、无 pageerror、圆角 ≤8px、主按钮对比 ≥4.5:1 |
| 构建 | `npm run build` | `tsc -b` + `vite build` 通过 |
| 单测 | `npx vitest run` | 71 files / 552 tests passed |

截图（**本地临时产物，未入库**，路径 `/tmp/ui-shots/t6/<页>-<宽>.png`，1440 与 390 各一张）
与冒烟截图（`/tmp/todo-for-ai-smoke-<页面>.png`，smoke 脚本自动生成）都只在本次验证机器上存在，
随会话结束可丢弃；复跑上面两条命令即可重新产出，故不纳入版本库。

## 逐页面族结论

| 页面族 | 页面 | 1440 | 390 | 本轮修正 |
| --- | --- | --- | --- | --- |
| 登录 | `/pages/login` | 无溢出；卡片 8px；GitHub/Gmail/游客三按钮前景 14.6 / 5.31 / 13 : 1 | 无溢出；角标 `width:auto` 完整显示「GitHub ★」 | 去掉重复的「支持的登录方式」区；页面底色改 `--mario-sky`；品牌按钮白字达标 |
| 首页与工作台 | `/pages` | 无溢出 | 无溢出 | 页头按钮组 `.page-header-flex` 可换行 |
| 任务与看板 | `/pages/tasks/1`、`/pages/kanban` | 无溢出 | 无溢出（原 583px 溢出） | 详情主/侧栏窄屏堆叠 `.task-detail-cols`；列宽按内容收紧 |
| 项目与组织 | `/pages/projects`、`/pages/organizations` | 无溢出 | 无溢出（原 819 / 1308px） | 表格容器 `overflow-x:auto`；卡片标题栏与 extra 可换行限宽 |
| 协作与 Agent | `/pages/agent-collaboration` | 无溢出 | 无溢出（原 1092px） | 顶部 11 个按钮工具条改用 `.page-header-flex` + `Space wrap` |
| 工作流 | `/pages/workflows`、`/pages/command-center` | 无溢出 | 无溢出 | 共享页头/卡片规则覆盖 |
| 控制台 | `/pages/console` | 无溢出；深色面板内圆角 6px | 无溢出 | 「新任务」主按钮白字 3.86→5.13:1（改 `--mario-green-dark`） |
| 个人助手 | `/pages/personal-agent`、`/pages/personal-agent/chat` | 无溢出；发送/保存白字 5.62:1 | 无溢出（原 670px） | 左栏由固定 300px 改宽度自适应，窄屏纵向堆叠 `.agent-chat-layout`；ACCENT 压深 |
| 会话看板 | `/pages/client-sessions` | 无溢出 | 无溢出 | 共享规则覆盖 |
| 通知与收件箱 | `/pages/notifications`、`/pages/inbox` | 无溢出 | 无溢出 | 共享分页/卡片规则 |
| 站点联邦 | `/pages/site-federation` | 无溢出 | 无溢出（原 719px） | 表格容器横向滚动 |
| 通用外壳（所有页） | 顶部导航 / 页脚 / 浮层 | 角标距屏幕右缘 8px；社群球、色板切换器均不压页脚 | 角标隐藏（<1023px 让位菜单）；浮层坐在页脚之上 | `--px-footer-reserve` 令牌统一浮层 bottom；角标负外边距 -24→-16px |

## 已知边界（如实记录）

- **管理员专属页面**（如 `/pages/user-management` 的后台内容）guest 身份只能看到
  「需要管理员权限」Result，无法实地复核管理员的标题/表格排布。本轮以共享层规则
  （`.page-header-flex`、`.ant-card-head-wrapper`、`.ant-table-wrapper`）兜底，
  真实浏览器门禁会在这些规则失效时报警。
- **肤色皮肤**：本轮以默认 `super-mario` 皮肤复核；其余 36 套色板由
  `tests/unit/theme/paletteReadability.test.ts`（对比度/可读性）与
  `designTokens.test.ts`（令牌映射）覆盖，未逐一截图。
- **Telegram 浮球**只在英文环境渲染（`language !== 'en'` 时返回 null），本轮中文环境
  未出现；其 CSS 与微信球共用同一 `--px-footer-reserve` 规则，几何由共享契约保证。

## 复跑

```bash
npm run build            # tsc -b && vite build
npx vitest run           # 71 files / 552 tests
SMOKE_BASE_URL=http://127.0.0.1:50131 npm run smoke:pages   # 14 页
npm run ui:audit         # 15 页 × 1440/390
```

需后端可达（默认 `127.0.0.1:50110`）；本地只访问 `127.0.0.1`，不用公网/隧道。
