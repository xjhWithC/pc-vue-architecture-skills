> **本文件是勾选视图。** 判据的定义以 `SKILL.md` 的硬规则表与 `references/` 为准；
> 两者不一致时以 `SKILL.md` 为准并回来修正本文件，不要为了过勾选而改判据。

# 任务 Checklist（每个任务开头复制一份）

> 用法：复制下面的模板到任务上下文 / 工单里，逐条勾选。
> **父级条目只有在它的所有子级条目完成后才允许勾选**（这是硬约束，不是建议）。
> 判据细节见 `references/workflow.md`（流程）与 `references/testing.md`（验收）。

```markdown
## 本任务
- 目标：<新建工程 / 加一个页面 / 改造某模块 / 修 bug>
- 页面或模块：<名称>
- 设计稿：<链接或标注来源>  接口契约：<链接或字段表>
- 同类页参考：<已有页面路径>
- 部署环境：内网 Nginx / 公网静态托管（写明 base 与域名）

## A. 开工前（缺一项不开工）
- [ ] 技术栈符合基线：Vue 3.4+ / Vue Router 4 / Pinia / Vite 6（`node scripts/gates/check_stack.mjs` 绿）
- [ ] 规模档已定（`architecture.config.json` 的 tier）；改档已写 ADR
- [ ] 设计稿标注可得（宽高、间距、字号、颜色）——不可得则记"缺稿"，禁止编
- [ ] 接口契约可得（端点、字段、可空、枚举）
- [ ] 分辨率与内核底线确认（如 1366 起、Chromium 100+）
- [ ] 路由模式与 base 确认（history + `/`；子路径写实，且与 Nginx `location` 一致）
- [ ] 权限码可得（页面级 + 按钮级）
- [ ] 现有 token / 基础组件盘点：哪些能复用
- [ ] 这个域有规格 README（路由 / 权限 / 验收），重大取舍已写 ADR

## B. 契约先行（不写模板）
- [ ] types：字段逐个对齐，ID 用 string、金额用分、时间用字符串
- [ ] api：端点写进 endpoints，适配层做形状转换，失败返回 AppError
- [ ] 权限码写进 permissions，路由 meta.perm 与按钮指令都引用它

## C. 结构（父级等子级完成才勾）
- [ ] L1 页面壳（取数 / 校验 / 跳转 / 四态 / 权限位）
  - [ ] L2 区块 A
    - [ ] L3 子组件 / 列表行
  - [ ] L2 弹层 / 抽屉 B
- [ ] 页面组件 `defineOptions({ name })` 且与路由 name 一致
- [ ] 文件行数 ≤400（超过就先拆）

## D. 八维自检（逐维打勾）
- [ ] 结构 □ 视觉 □ 状态 □ 交互 □ 生命周期 □ 路由权限 □ 接口契约 □ 体验
- [ ] 视觉：所有颜色/间距/字号/圆角/层级都来自 token（无裸值）
- [ ] 交互：hover / active / focus / disabled / loading / selected 六态齐备
- [ ] 键盘：Tab 顺序与视觉一致，焦点环可见，Esc 可关弹层
- [ ] 状态：筛选/分页/排序进 URL；刷新与返回能恢复
- [ ] 生命周期：轮询/监听/请求在 onDeactivated 与 onBeforeUnmount 都清理
- [ ] 权限：无权限时页面 403、按钮不可见/禁用且给出原因

## E. 门禁与验收
- [ ] `pnpm run typecheck` 0 error
- [ ] `pnpm run lint` 0 warning
- [ ] `pnpm run test` 绿（新增逻辑补单测）
- [ ] `pnpm run build` 成功
- [ ] `node scripts/gates/check_bundle.mjs` 在预算内
- [ ] `node scripts/gates/check_structure.mjs` 绿
- [ ] `node scripts/gates/check_tokens.mjs` 绿
- [ ] `node scripts/gates/check_a11y.mjs` 绿
- [ ] `node scripts/gates/check_routes.mjs` 绿
- [ ] `node scripts/gates/selftest.mjs` 绿（判据能红）
- [ ] `pnpm run check` 一条命令全绿（按 tier；`--tier s` 可临时降档）
- [ ] `pnpm run report` 出过一份健康度（页面行数 / 裸值 / 豁免 / 依赖违规）
- [ ] 1366×768 实机（或 DevTools 视口）打开一遍
- [ ] 深链刷新一次（不闪 404、不丢筛选）

## F. 反哺（修过 bug 才需要）
- [ ] 根因三分类已定（盲区 / 缺陷 / 偏差）
- [ ] 落点已定（门禁 > 规则 > 教训库），说明为什么不是另外两个
- [ ] 若加门禁：阳性 + 阴性对照已加，已接进 `check_all`
- [ ] 若加豁免：理由 + 到期日期 + 可执行清单已写

## 结论（回复里必须写）
- 改动文件清单
- 每处关键决定一句话（写法 → 为什么）
- 未覆盖 / 存疑点（如实列，不假装完成）
```
