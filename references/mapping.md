# 设计稿 → Vue 落地对照（布局 / 间距 / 控件 / 状态 / 表格 / 表单 / 弹层）

> 本文件是「PC 后台 · Vue3 架构设计」技能的分册，**不引用任何具体项目**。
> 何时读：把一份 Figma/Sketch 稿实现成页面；或评审"像不像稿"。

## 目录

- **1. 从哪里取真值（顺序不能反）**
- **2. 布局与栅格**
- **3. 间距映射表**
- **4. 控件高度与密度**
- **5. 文字与行高**
- **6. 圆角 / 描边 / 阴影**
- **7. 交互态全表（PC 与移动端最大的差别）**
- **8. 表格：设计稿 → 组件 props**
- **9. 表单：设计稿 → 校验与布局**
- **10. 四态：空 / 载 / 错 / 骨架**
- **11. 弹层选型（dialog / drawer / popover / tooltip）**
- **12. 图标**
- **13. 四类页面骨架**
- **14. 逐值量测的十条纪律**

---

## 1. 从哪里取真值（顺序不能反）

1. **设计稿的标注值**（Figma Dev Mode / Zeplin 的 px）；
2. **设计系统里已有的 token**（有就直接用，别新增）；
3. **同类页面的既有实现**（`grep` 现有组件，先看别人怎么写的）；
4. 截图取色 —— **只能用来验证**，不能用来定值（压缩与色彩配置会让它偏 2–5%）。

**禁止**："看着差不多"直接写一个数。写不出出处（稿子哪个图层 / 哪个 token）就先别写。

---

## 2. 布局与栅格

| 项 | PC 约定 | 说明 |
|----|---------|------|
| 设计基准宽 | 1440 或 1920（**问清楚**，两者差 33%） | 1440 稿按 1:1 像素实现；1920 稿要确认"是否缩放" |
| 最小支持宽 | 1024 | 小于它出横向滚动条，而不是压塌三栏 |
| 内容最大宽 | 1600 | 超宽屏（2560）下内容居中，不让表格拉成一条线 |
| 栅格 | 12 列 / 24px gutter（有设计系统时以它为准） | 中后台多数页面用"侧栏 + 内容区"，栅格只用于内容区内部 |
| 侧栏 | 208 展开 / 64 折叠 | 折叠阈值由**窗口宽**决定，不由用户手动（可手动覆盖） |
| 顶栏 | 48 | 含面包屑与全局操作 |
| 标签栏 | 36 | 多标签场景才有 |

```css
.shell {
  display: flex;
  height: 100%;
}
.shell__sider {
  flex: 0 0 var(--layout-sider-width);
}
.shell__content {
  flex: 1;
  min-width: 0; /* 关键：不加它，内部的表格/代码块会把 flex 撑破，出现整页横向滚动 */
  overflow: auto;
}
```

**`min-width: 0` 是 PC 布局第一坑**：flex 子项默认 `min-width: auto`，内部超宽内容会把容器顶开。

---

## 3. 间距映射表

| 设计稿标注 | 用哪个 token | 典型位置 |
|-----------|-------------|---------|
| 4 | `--space-1` | 图标与文字、标签内距 |
| 8 | `--space-2` | 按钮内距、相邻控件 |
| 12 | `--space-3` | 表格单元格左右、紧凑卡片 |
| 16 | `--space-4` | 卡片内距、内容区四周 |
| 20 | `--space-5` | 表单行之间 |
| 24 | `--space-6` | 区块之间、宽松卡片 |
| 32 | `--space-8` | 页面级分组 |
| 40 / 48 | `--space-10` / `--space-12` | 空态、登录页留白 |

**允许的偏差**：设计稿写 14 时，用 12 或 16（贴近 4pt 网格的一档），并在组件注释里写一句"稿 14 → 取 16"。
**不允许的偏差**：自己新增 `--space-3-5: 14px`（档位膨胀比 2px 偏差更糟）。

---

## 4. 控件高度与密度

| 控件 | default | compact | comfortable |
|------|---------|---------|-------------|
| 小按钮 / 小输入 | 28 | 24 | 32 |
| 标准按钮 / 输入 / 选择器 | 32 | 28 | 36 |
| 大按钮（表单主操作） | 40 | 32 | 44 |
| 表格行 | 40 | 32 | 48 |

**判据**：同一页面里"标准控件"高度必须一致。出现 30/32/34 三种，就是没走 token。

---

## 5. 文字与行高

```
设计稿 font-size: 14, line-height: 20  →  fontSize: var(--font-size-base), line-height: 1.4286
设计稿 font-size: 14, line-height: 1.5 →  line-height: var(--line-height-normal)
```

| 场景 | 字号 | 行高 |
|------|------|------|
| 表格正文 | 14 | 1.5 |
| 表格表头 | 13 或 14（字重 500） | 1.5 |
| 表单标签 | 14 | 1.5 |
| 辅助说明 / 校验错误 | 12 | 1.5 |
| 页面标题 | 20 | 1.25 |
| 统计数字 | 24–32（**tabular-nums**） | 1.2 |

---

## 6. 圆角 / 描边 / 阴影

| 设计稿 | 实现 |
|--------|------|
| `border-radius: 2` | `--radius-sm` |
| `4` | `--radius-md` |
| `8` | `--radius-lg` |
| `999`（胶囊） | `--radius-pill`（只有标签/胶囊按钮用） |
| `border: 1px solid #e5e6eb` | `var(--border-width) solid var(--color-border)` |
| 阴影 `0 1px 2px rgba(0,0,0,.06)` | `--shadow-1` |
| 阴影 `0 4px 12px rgba(0,0,0,.10)` | `--shadow-2` |
| 阴影 `0 8px 24px rgba(0,0,0,.14)` | `--shadow-3` |

**阴影必须来自三档**：稿子里常出现 6 种阴影（设计师随手调的），实现时归到最接近的一档，
并在组件注释里记录归并关系。

---

## 7. 交互态全表（PC 与移动端最大的差别）

| 态 | 触发 | 视觉变化 | 实现要点 |
|----|------|---------|---------|
| default | — | 基础样式 | — |
| **hover** | 鼠标悬停 | 背景变化 / 边框加深 / 出现操作按钮 | `@media (hover: hover)` 内才生效；触屏 PC 不要误触发 |
| **active** | 按下 | 背景再深一档 / 缩放 0.98（慎用） | 只改颜色，不做位移（位移会让密集列表抖动） |
| **focus** | Tab 键到达 | **焦点环**（2px，`--color-focus-ring`） | 用 `:focus-visible`；`outline: none` 必须配替代 |
| focus（鼠标点击） | 点击后 | 通常不显示焦点环 | `:focus-visible` 天然满足 |
| **disabled** | 不可用 | 文字 `--color-text-disabled` + 禁止指针 | 必须同时 `disabled` 属性（不能只改样式） |
| **loading** | 请求中 | 按钮内 spinner / 骨架 / 遮罩 | 必须能恢复；禁双击 |
| **selected** | 选中 | 背景 + 左侧色条 + 字重 | 不能只靠颜色（配图标或字重，色盲可用） |
| danger-hover | 删除类悬停 | 文字变 `--color-danger` | 危险操作要二次确认 |

```vue
<button type="button" class="btn" :disabled="loading">
  {{ loading ? '保存中…' : '保存' }}
</button>

<style scoped>
.btn {
  height: var(--control-height-md);
  padding: 0 var(--space-4);
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-bg-container);
  color: var(--color-text-primary);
  cursor: pointer;
  transition: background var(--duration-fast) var(--easing-standard);
}
@media (hover: hover) {
  .btn:hover:not(:disabled) {
    background: var(--color-bg-hover);
  }
}
.btn:disabled {
  color: var(--color-text-disabled);
  cursor: not-allowed;
}
</style>
```

---

## 8. 表格：设计稿 → 组件 props

| 设计稿特征 | el-table-column 写法 | 注意 |
|-----------|---------------------|------|
| 列宽固定 | `width="120"` | 只有内容长度稳定的列才写死 |
| 列宽弹性 | `min-width="160"` | **优先用它**：写死 `width` 会在窄屏挤压其他列 |
| 操作列在右侧不动 | `fixed="right"` | 固定列 + 横向滚动时必须有，否则操作按钮被滚走 |
| 长文本 | `show-overflow-tooltip` | 不要自己写 ellipsis + title（交互不一致） |
| 状态列 | `<el-tag>` + 文案映射 | 颜色**不是唯一信号**：必须同时有文字 |
| 金额列 | `align="right"` + `tabular-nums` + 千分位 | 单位写在表头（"金额（元）"），不要在每行写"元" |
| 多选 | `type="selection"` + `row-key` | 没有 `row-key` 时翻页会丢选中 |
| 行内编辑 | 用表单组件 + 保存态 | 别把整表做成可编辑（校验与撤销都爆炸） |

**表格四态**（缺一个就会被投诉）：

```vue
<EmptyState v-if="state.error" title="加载失败" :desc="state.error.friendly" retry-text="重试" @retry="load(true)" />
<el-table v-else v-loading="state.loading" :data="state.list" row-key="id">
  <template #empty>
    <EmptyState v-if="state.loaded" title="暂无数据" desc="调整筛选条件后再试" />
    <span v-else>加载中…</span>
  </template>
</el-table>
```

**分页**：`page` 与 `pageSize` 都进 URL；改变筛选条件时**必须回到第 1 页**（不重置是高频 bug）。

---

## 9. 表单：设计稿 → 校验与布局

| 项 | 约定 | 理由 |
|----|------|------|
| label 位置 | 中后台用**右对齐 + 固定宽度**，或顶部对齐 | 右对齐扫描效率高；顶部对齐在窄容器更稳 |
| label 宽 | 用 token（如 96/112），同页统一 | 逐行不同宽会出现"锯齿" |
| 必填标识 | 红色 `*` 在 label 前 | 只加在必填上；不要"非必填"也标 |
| 校验时机 | `blur` + 提交时全量 | 输入时就报红会让用户打字被打断 |
| 错误文案 | 字段下方、红色 12px、与字段间距 4 | 不要用 toast 报字段错误 |
| 首个错误 | 提交失败后**滚动到视口中间 + 聚焦该字段** | 长表单里报错在屏幕外 = 没报 |
| 帮助文案 | 字段下方灰字 | 与错误文案占同一位置（不要同时出现） |
| 提交按钮 | 主按钮在左，取消在右（或反之，但全站统一） | 混排会让用户误点 |
| 幂等 | 提交中禁用 + 请求级去重 | 双击提交 = 重复单据 |
| 离开确认 | 有脏数据时 `onBeforeRouteLeave` 确认 | 用户点侧栏就走，数据全丢 |

```ts
const dirty = ref(false);
watch(form, () => (dirty.value = true), { deep: true });

onBeforeRouteLeave(async () => {
  if (!dirty.value) return true;
  try {
    await ElMessageBox.confirm('有未保存的修改，确定离开？', '提示', { type: 'warning' });
    return true;
  } catch {
    return false;
  }
});
```

---

## 10. 四态：空 / 载 / 错 / 骨架

| 态 | 用什么 | 文案要求 |
|----|--------|---------|
| 加载 | 骨架屏（表格/卡片）或 `v-loading` | 超过 300ms 才显示（避免闪烁）；超过 5s 给"仍在加载"提示 |
| 空 | `EmptyState`（插图 + 一句为什么 + 一个动作） | 说清"为什么空"：没数据 / 没筛选到 / 没权限 |
| 错 | `EmptyState` + 重试 | 错误文案来自 `AppError.friendly`，**不显示堆栈** |
| 无更多 | 列表底部"没有更多了" | 与"加载中"分开，否则用户一直等 |

**判据**：每个列表页都能人为造出这四态（空：清空筛选；错：断网；无更多：翻到底）。

---

## 11. 弹层选型（dialog / drawer / popover / tooltip）

| 组件 | 什么时候用 | 不要用它做 |
|------|-----------|-----------|
| `dialog` | 需要用户决策的**短**任务（确认、小表单） | 长表单（滚动 + 焦点管理容易坏） |
| `drawer` | 侧边详情 / 筛选面板 / 不影响上下文的编辑 | 需要用户"看到背后内容对比"的任务 |
| `popover` | 轻量信息 + 1~2 个操作（列设置、快捷筛选） | 承载表单（会被误关） |
| `tooltip` | 纯说明（图标含义、截断文本全文） | 放可点击内容（鼠标移过去就消失） |
| `message` | 操作结果（成功/失败） | 字段级校验错误 |
| `notification` | 异步任务完成（导出好了） | 需要用户立刻决策的事 |

**弹层的三条硬要求**：
1. Esc 关闭；2. 打开时焦点进入弹层（focus trap）；3. 关闭后焦点回到触发元素。
这三条任一缺失，键盘用户就会"卡住"。

---

## 12. 图标

| 项 | 约定 |
|----|------|
| 尺寸 | 14 / 16 / 20 / 24 四档；正文旁用 16，按钮内用 14–16 |
| 线宽 | 同一套图标库内统一（1.5 或 2），不要混 |
| 颜色 | `currentColor`（跟随文字色），不要给图标单独写颜色 |
| 与文字间距 | `--space-1`（4–8） |
| 可点击图标 | 必须有 `aria-label` + 最小 28×28 点击区 + 悬停背景 |
| 只有图标的按钮 | 必须配 tooltip（否则没人知道是什么） |

---

## 13. 四类页面骨架

```vue
<!-- 列表页 -->
<PageContainer title="订单列表" desc="支持按单号/客户筛选">
  <template #extra>
    <el-button type="primary" @click="create">新建</el-button>
  </template>
  <el-form inline @submit.prevent>…</el-form>
  <el-table … />
  <div class="pager"><el-pagination … /></div>
</PageContainer>

<!-- 表单页 -->
<PageContainer :title="isCreate ? '新建' : '编辑'">
  <el-form ref="formRef" :model="form" :rules="rules" label-position="top" @submit.prevent="submit">
    …
  </el-form>
</PageContainer>

<!-- 详情页 -->
<PageContainer title="订单详情">
  <el-descriptions :column="3" border>…</el-descriptions>
  <el-tabs>…</el-tabs>
</PageContainer>

<!-- 看板页 -->
<PageContainer title="经营看板">
  <el-radio-group v-model="range" />
  <div class="grid"><ChartCard v-for="item in cards" :key="item.key" … /></div>
</PageContainer>
```

**看板页的额外纪律**：图表必须**动态 import**（首屏不加载图表库）；每个卡片自己有加载/空/错态；
窗口 `resize` 要防抖（80–150ms），否则拖拽窗口会卡。

---

## 14. 逐值量测的十条纪律

1. 量"框到框"的距离，不是"字到字"（行高会骗人）。
2. 内距与外距分开量：设计稿的 padding 与 margin 在实现里也分开写。
3. 表格列宽优先 `min-width`；写死 `width` 的列不超过 3 个。
4. 圆角与描边要**成族**统一，不许逐处不同。
5. 阴影归到三档，并记录归并关系。
6. 字号与行高一起量；只抄字号会让行距全错。
7. 图标量"墨迹"（实际着墨范围），不是量画布。
8. 暗色下重看一遍所有对比度（亮色合格不代表暗色合格）。
9. 三档密度各看一遍（紧凑档最容易露馅：文字被裁）。
10. 拿不到标注就问，**不许估**。估出来的值在评审时无法解释。
