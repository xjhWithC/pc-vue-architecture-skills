# 设计 token 体系（三层 / 单位 / 密度 / 暗色 / 棘轮）

> 本文件是「PC 后台 · Vue3 架构设计」技能的分册，**不引用任何具体项目**。
> 何时读：动任何颜色、间距、字号、圆角、阴影、层级、动效。

## 目录

- **1. 三层模型（L1 / L2 / L3）**
- **2. 命名规则（按角色，不按外观）**
- **3. 单位：PC 上为什么用 px，而不是 rpx / rem / vw**
- **4. 间距与尺寸（4pt 起步，8pt 对齐）**
- **5. 字号、行高与数字**
- **6. 颜色：暗色、透明度、对比度**
- **7. 描边、圆角、阴影、层级**
- **8. 密度三档（同一套 token 切三档）**
- **9. 动效**
- **10. 字体治理**
- **11. 组件库适配层（让内建值也走 token）**
- **12. token 棘轮与新增流程**
- **13. 十条反模式**

---

## 1. 三层模型（L1 / L2 / L3）

| 层 | 内容 | 谁能用 | 例子 |
|----|------|--------|------|
| **L1 基础量值** | 一个具体数值，无语义 | **只在 token 文件内** | `--gray-900: #1d2129`、`--space-4: 16px` |
| **L2 语义槽位** | 角色，随主题变化 | **页面与组件只用这层** | `--color-text-primary`、`--color-bg-container` |
| **L3 组件级** | 绑定某个组件的尺寸契约 | 该组件专用，**禁止跨组件互抄** | `--layout-sider-width`、`--row-height-md` |

**为什么必须分层**：暗色模式只该改 L2。如果页面直接引用 L1（`var(--gray-900)`），
暗色下就会出现"文字还是黑的"——而这类 bug 在亮色模式下**永远测不出来**。

**判据**：`check_tokens.mjs` 只允许 `src/theme/` 出现裸值；`src/theme/` 里的 L1 也不许被页面直接引用
（人工审查项：`grep -r "var(--gray-" src --exclude-dir=theme` 应为 0）。

---

## 2. 命名规则（按角色，不按外观）

| 做法 | 例子 | 结果 |
|------|------|------|
| ✅ 按角色 | `--color-text-secondary`、`--color-bg-hover`、`--color-border` | 换主题时不用改名字 |
| ❌ 按排序号 | `--gray-700` 直接用在页面 | 插一档就没位置；暗色下必错 |
| ❌ 按外观 | `--color-dark-grey`、`--bg-light` | 暗色一开，语义整个反转 |
| ❌ 按品牌 | `--mybrand-red` | 品牌改名即全库失效 |

组件级 token 用「组件名 + 部位 + 尺寸」：`--layout-header-height`、`--control-height-md`、`--cell-padding-y`。
**尺寸后缀统一**：`xs / sm / md / lg / xl`（从小到大），不要混用 `small/normal/big`。

---

## 3. 单位：PC 上为什么用 px，而不是 rpx / rem / vw

| 单位 | 在 PC 中后台的表现 | 结论 |
|------|-------------------|------|
| `px`（CSS 逻辑像素） | 1px 在高 DPI 上会被渲染成 1~1.5 设备像素，边框略粗但可控 | **默认选它** |
| `rem` | 跟随浏览器"默认字号"设置（用户改成 20px 时整站放大 1.43 倍，表格立刻溢出） | 不用 |
| `vw` | 窗口宽度一变，字号/间距跟着变，1366 与 2560 上完全是两个产品 | 不用（除大屏专用页） |
| `rpx`（小程序单位） | 750 稿基准，与 PC 的 1:1 像素设计对不上 | 不用 |
| `em` | 容易与父级字号叠加，嵌套两层就失控 | 仅用于"相对自身字号"的场景（如图标与文字比值） |

**高 DPI 与缩放**：Windows 常见 125% / 150% 缩放，此时 1px 边框会被渲染成 1.25 设备像素，
可能出现"某些行粗、某些行细"。处置：**不要**为了追求"绝对 1 物理像素"去写 `0.5px`（不同浏览器渲染不一致）；
统一用 `--border-width: 1px`，接受轻微差异。需要更紧凑时用**密度档**，不要改描边。

---

## 4. 间距与尺寸（4pt 起步，8pt 对齐）

| token | 值 | 典型用途 |
|-------|----|---------|
| `--space-1` | 4px | 图标与文字之间、紧凑内距 |
| `--space-2` | 8px | 按钮内距、标签间距 |
| `--space-3` | 12px | 表格单元格左右内距 |
| `--space-4` | 16px | 卡片内距、页面内容内距 |
| `--space-5` | 20px | 区块之间 |
| `--space-6` | 24px | 页面区块分隔 |
| `--space-8` | 32px | 大区块分隔 |
| `--space-10` | 40px | 空态上下留白 |
| `--space-12` | 48px | 页面级大留白 |

**四条纪律**：

1. **档位不要膨胀**：9 档够用。出现 `--space-7: 28px` 这种"只为这一处"的档，说明该处该重新设计。
2. **同方向多层内距不要加起来写一个数**：父级 gap + 子级 padding 各自有归属，合并后就无法单独调。
3. **零值写 `0`**，不要 `0px`（`0px` 在某些压缩器里会被保留成无意义字符）。
4. **控件高度是 L3 契约**：`--control-height-sm/md/lg`，页面不许直接写 `height: 32px`。

---

## 5. 字号、行高与数字

| 用途 | 字号 token | 行高 token | 说明 |
|------|-----------|-----------|------|
| 辅助信息 / 表格内标签 | `--font-size-xs`（12） | `--line-height-normal`（1.5） | 低于 12 在 1080p 上不可读 |
| 次要文字 / 标签 | `--font-size-sm`（13） | normal | 中后台最常见的一档 |
| 正文 / 表格内容 | `--font-size-base`（14） | normal | **PC 正文基准** |
| 小标题 | `--font-size-lg`（16） | tight（1.25） | |
| 页面标题 | `--font-size-xl`（20） | tight | |
| 登录/欢迎页大标题 | `--font-size-2xl`（24） | tight | 再大就只适合营销页 |

**行高是倍数，不是像素**：`line-height: 20px` 在 14px 字号下等于 `1.4286`。
写像素会在字号变化时错位；写倍数则自动跟随。

**数字必须对齐**：金额、数量、统计列加 `font-variant-numeric: tabular-nums;`
否则 1 和 8 宽度不同，同一列数字看起来"跳"。财务表还必须**右对齐 + 小数位固定**。

**不要用字号当层级**：中后台常见错误是"标题 20、副标题 18、正文 16、说明 15"四档挤在一起。
层级靠**字重 + 颜色 + 间距**，字号最多三档。

---

## 6. 颜色：暗色、透明度、对比度

**(1) 语义槽位最小集**（缺一个，页面就会自己发明）：

```
背景：bg-page / bg-container / bg-elevated / bg-muted / bg-hover / bg-active / bg-mask
文字：text-primary / text-regular / text-secondary / text-disabled / text-inverse
描边：border / border-strong / divider
品牌与状态：brand / brand-hover / brand-active / success / warning / danger / info / focus-ring
```

**(2) 暗色只改 L2**：

```css
[data-theme='dark'] {
  --color-bg-page: #14100f;
  --color-text-primary: #f6f1ec;
  --color-border: #3a312b;
  /* L1 一律不动：L1 是"值"，不是"角色" */
}
```

两个必须同时处理的点：
- **组件库暗色**：Element Plus 用 `html.dark` 类，不是属性选择器 ⇒ 切主题时**同时**设 `data-theme` 与 `classList.toggle('dark')`。
- **首屏闪白**：主题判定要在 CSS 加载前完成（`index.html` 里一小段内联脚本读偏好）。
  脚本必须**同时**写 `data-theme` 与 `classList.toggle('dark')` —— 只写前者，EP 控件仍会先亮后暗。
- **CSP 与这段内联脚本**：推荐 `script-src 'self'` 会拦掉内联脚本。两种合法做法：① 构建期注入 nonce
  （`script-src 'nonce-xxx'`）；② 用 `'sha256-<hash>'` 把这一段加入白名单。
  **不要**为了这个把策略放宽成 `'unsafe-inline'`，也不要改成外链 `defer` 脚本——那样脚本在样式之后执行，
  防闪白就失效了（见 `deploy.md` 的安全头一节）。

**(3) 透明度**：半透明色一律用 `rgba()` / `color-mix()`，但**不要用它做"低对比文案"**。
对比度要在**最终合成色**上算：`text-secondary` 在 `bg-page` 上若低于 4.5:1，就不是"次要"，是"看不清"。

**(4) 对比度判据（建议加为第 7 条门禁）**：
在 Node 里算相对亮度，对每对 `(前景, 背景)` 断言比值 ≥4.5（正文）/ ≥3（大字号与图标）。
好处：换品牌色时立刻知道"哪里变糊了"，而不是上线后被投诉。

**(5) 渐变与遮罩**：渐变端点也用 token（`--brand-gradient-from/to`），且**端点尽量不透明** ——
半透明渐变叠在深浅两种底色上会呈现两种色相，暗色下尤其明显。

### 6.1 主题预设 A：红金主白（节庆 / 党建 / 校园文化场景）

**分工先定，再选色**。红金白最容易翻车的地方是"红金都当强调"——满屏都在喊，就不是强调。

| 角色 | 用哪个 | 只用在哪 | 不要用在哪 |
|------|--------|---------|-----------|
| **主色（红）** | `--color-brand` `#c8102e` | 主按钮、链接、选中文字、焦点环 | 大面积背景（刺眼，且与危险色混淆） |
| **强调（金）** | `--color-accent` `#c9a227` | 当前所在标记、徽标、等级/荣誉、极少量分隔装饰 | 正文、图标默认色、按钮主色 |
| **底（暖白）** | `--color-bg-page` `#f7f3ef` | 页面底、卡片底 | 纯白满屏（配红会显脏、显冷） |
| **字（墨）** | `--color-text-primary` `#1a1512` | 正文与标题 | 纯黑（`#000` 在暖底上过硬） |

**中性色不要用纯灰**：纯灰（`#f5f5f5` / `#999`）和红放在一起会显脏，用**暖灰（ink 系）**才有纸感：

```
ink-0   #ffffff   ink-25  #fbf8f5   ink-50  #f7f3ef   ink-100 #f1eae4
ink-200 #e6dcd3   ink-300 #cfc1b5   ink-400 #a8968a   ink-500 #7a685c
ink-600 #5f4f44   ink-700 #4a3c33   ink-800 #2e2621   ink-900 #1a1512
red-100 #fbe9ec   red-400 #e04b62   red-500 #c8102e   red-600 #a50d25   red-700 #7d0a1c
gold-100 #f7efd9  gold-400 #d9b44a  gold-500 #c9a227  gold-600 #a9861b
```

**四条纪律**：

1. **危险色与主色必须拉开明度**：`--color-danger` 用深绛红 `red-700`（`#7d0a1c`），
   否则"删除"按钮看起来像主按钮 —— 这是后台最危险的误点来源。
2. **金色不用于正文**：高饱和黄相在暖白上小字对比度不足且刺眼，只做标记与装饰。
3. **红色不做大面积背景**：整块红底会被当成"错误页/危险区"；红只出现在可点元素上。
4. **对比度按最终合成色算**：`ink-500` 在 `bg-page` 上约 4.7:1（刚过 AA）；再浅一档 `ink-400` 只能用于禁用/占位。

**暗色不是把亮色调暗**：暖白 → 深棕黑（`#14100f`），红色提亮一档做可读（文字链接用 `red-400`）；
金色在暗底更跳，用量要更少。

### 6.2 主题预设 B：藏蓝主 · 中国红强调 · 青绿正向（默认，政企 / 教育）

红金适合节庆与校园文化，但**数据密集的后台**久看容易"热"，而且红同时当主色和危险色会语义重叠。
政企/教育类产品更稳的分工是：**藏蓝主调 + 红只做政策强调 + 青绿表达达标**。

| 角色 | 用哪个 | 只用在哪 |
|------|--------|---------|
| 主色（藏蓝） | `--color-brand` `#163a5f` | 导航、主按钮、链接、焦点环 |
| 强调（中国红） | `--color-accent` `#c8102e` | 当前所在、关键数字、趋势柱（点缀） |
| 正向（青绿） | `--color-success` `#0e7c66` | 达标率、通过、增长（避免"红=通过"的歧义） |
| 荣誉（金） | `--gold-500` `#c9a227` | 双高/获奖徽标，少量使用 |
| 底（冷灰） | `--color-bg-page` `#f4f6f9` | 页面底；卡片保持纯白 |

```
ink-0 #ffffff  ink-25 #fafbfc  ink-50 #f4f6f9  ink-100 #edf1f5
ink-200 #dce3eb ink-300 #c3cdd9 ink-400 #94a3b3 ink-500 #64748b
ink-600 #4a5568 ink-700 #334155 ink-800 #1e293b ink-900 #0f172a
navy-100 #e8eef7 navy-400 #2f5c8f navy-500 #163a5f navy-600 #102c49 navy-700 #0b2036
red-500 #c8102e  red-700 #7d0a1c  teal-500 #0e7c66  gold-500 #c9a227
```

**怎么选**：面向政府/学校/国企的"管理后台"用 B；面向活动、门户、文化展示用 A。
两套都只动 L1，L2 语义槽位与页面**一行不改**——这就是三层模型的意义。

**换主题只改 L1**：蓝灰版只需把 `red-*` 换成 `#1677ff` 系、`gold-*` 换成中性蓝，
`--color-brand` / `--color-accent` 与所有 L2 槽位**一行不动** —— 这就是三层模型的意义。

**判据**：

- `grep -r "var(--red-\|var(--gold-\|var(--ink-" src --exclude-dir=theme` 应为 0（页面只用 L2）；
- 暗色 + 紧凑密度下，红色文字与金色标记仍能读；
- 灰度打印后状态仍可区分（颜色不是唯一通道，见 §3.3(7)）。

---

## 7. 描边、圆角、阴影、层级

| 项 | 规则 | 判据 |
|----|------|------|
| 描边 | `--border-width: 1px` / `--border-width-strong: 2px`；颜色走 `--color-border` | 页面里不许出现 `1px solid` 字面量 |
| 圆角 | `--radius-sm: 2` / `md: 4` / `lg: 8` / `pill: 999`；**同一族控件统一**，不许逐处不同 | 三个按钮三种圆角 = 视觉噪音 |
| 阴影 | `--shadow-1/2/3` 三档，对应"卡片 / 浮层 / 模态"；不允许页面自定义 | 阴影是层级语言，多了就没有层级 |
| 层级 | `--z-sticky:100 / dropdown:1000 / fixed:1010 / modal:1050 / message:1060 / tooltip:1070` | 页面写 `z-index: 9999` 直接判红 |

**阴影与背景的顺序**：CSS 的 `box-shadow` 画在背景**之上**（与 Flutter 相反），
所以半透明背景会让阴影从底色里透出来。中后台里正确做法是阴影只用在**不透明**的容器上。

---

## 8. 密度三档（同一套 token 切三档）

为什么 PC 需要密度：财务/审计要"看得清"（行高 48），运营/客服要"一屏多行"（行高 32）。
用**两套页面**去实现是灾难；用一组 token 覆盖 L3 才是可持续的。

| token | compact | default | comfortable |
|-------|---------|---------|-------------|
| `--control-height-sm` | 24 | 28 | 32 |
| `--control-height-md` | 28 | 32 | 36 |
| `--control-height-lg` | 32 | 40 | 44 |
| `--row-height-sm` | 28 | 32 | 40 |
| `--row-height-md` | 32 | 40 | 48 |
| `--row-height-lg` | 40 | 48 | 56 |
| `--cell-padding-y` | 4 | 8 | 12 |

```css
[data-density='compact'] {
  --control-height-md: 28px;
  --row-height-md: 32px;
  --cell-padding-y: var(--space-1);
}
```

**密度切换的三条纪律**：
1. 只覆盖**尺寸类** token，不覆盖颜色（否则暗色 + 密度的组合会爆炸）；
2. 密度挂在 `<html data-density>` 上并持久化，页面不许自己判断密度；
3. 切换后必须**不出现横向滚动**（表格列宽用 `min-width`，不要写死总宽）。

---

## 9. 动效

| 场景 | 时长 | 曲线 |
|------|------|------|
| 悬停 / 按下反馈 | `--duration-fast`（120ms） | `--easing-standard` |
| 展开 / 折叠 / 抽屉 | `--duration-base`（200ms） | standard |
| 模态进出 | 200–250ms | standard |
| 数据刷新 | 不放大动效（PC 高频操作，动效会拖慢节奏） | — |

**必须尊重 `prefers-reduced-motion`**：

```css
@media (prefers-reduced-motion: reduce) {
  * {
    animation-duration: 1ms !important;
    transition-duration: 1ms !important;
  }
}
```

---

## 10. 字体治理

- **默认用系统字体栈**（零字体资产、零首屏请求、中文渲染最稳）：
  `-apple-system, "Segoe UI", "Microsoft YaHei", "PingFang SC", "Hiragino Sans GB", Roboto, sans-serif`。
- 品牌字体才自托管，且**必须做子集化**（中文全量 5–10MB，子集后可压到 200–600KB）。
  子集化后文件名带 hash，长缓存；`@font-face` 加 `font-display: swap`。
- **`font-display: swap` 的代价**：首帧用系统字体，字体到齐后跳一次。中后台表格里这次跳动很显眼，
  所以正文**不建议**用自定义字体，只有标题/品牌区用。
- **等宽数字**：`font-variant-numeric: tabular-nums`（不用额外字体）。
- 字体族**只允许一个主 family**；等宽（`--font-family-mono`）只用于 code / ID / 流水号。

---

## 11. 组件库适配层（让内建值也走 token）

组件库（Element Plus / Naive UI）自带的 CSS 变量**必须被映射**，否则会出现：
"页面用 token 改了主色，按钮还是默认蓝"。

```css
:root {
  --el-color-primary: var(--color-brand);
  --el-bg-color: var(--color-bg-container);
  --el-text-color-primary: var(--color-text-primary);
  --el-border-color: var(--color-border);
  --el-border-radius-base: var(--radius-md);
  --el-font-size-base: var(--font-size-base);
  --el-component-size: var(--control-height-md);
}
```

**顺序约束**：`tokens.css` → `base.css` → `element-adapter.css`，且都 **在组件库 CSS 之后**引入；
顺序反了会被组件库默认值覆盖，症状是"改了没生效"。

**判据**：暗色 + 紧凑密度同时开启，抽 3 个页面看是否有"某一块没变"——
没变的那一块，就是漏映射的变量。

---

## 12. token 棘轮与新增流程

**新增 token 的 6 步**：

1. 回设计稿/设计系统找真值（不要从截图取色）；
2. 在 `tokens.css` 里 `grep` 是否已有同值或近义 slot；
3. 补 L2 语义 slot（必要时先补 L1），注释写清**用途 + 出处 + 换算**；
4. 页面改引用该 slot；
5. 跑 `node scripts/gates/check_tokens.mjs`；
6. 暗色 + 三档密度各看一遍。

**棘轮（ratchet）机制**：存量裸值记入 `token_baseline.json`，之后**只许降不许升**。

```
node scripts/gates/check_tokens.mjs                  # 对比基线，上涨即 exit 1
node scripts/gates/check_tokens.mjs --update-baseline # 存量确认后重置（必须人审，别当通过按钮）
```

四个指标：`rawHexColor`（裸色值）/ `rawPx`（裸像素）/ `rawBorderRadius`（裸圆角）/ `rawZIndex`（裸层级）。
**为什么是四个**：少一个，就会有人从没被量的那一维绕过去（典型：色值全走 token，圆角到处 3px/5px）。

**自证**：故意在页面写 `color: #ff0000`，门禁必须变红。做不到就说明它在空转。

---

## 13. 十条反模式

| # | 反模式 | 症状 | 改法 |
|---|--------|------|------|
| 1 | 页面直接写 `#fff` / `12px` | 暗色下局部失效；换品牌色漏改 | 走 L2 slot |
| 2 | 用 `--gray-700` 这类 L1 直接用在页面 | 暗色反转失效 | 换成语义 slot |
| 3 | 一档字号写 15/17/19 | 层级靠字号堆，视觉很吵 | 三档字号 + 字重/颜色做层级 |
| 4 | 用 `rem` 做整站缩放 | 用户改默认字号后表格溢出 | 用 px + 密度档 |
| 5 | 用 `vw` 让布局随窗口缩放 | 1366 与 2560 是两个产品 | 固定档位 + 内容最大宽 |
| 6 | 半透明文字当"次要色" | 对比度不足 4.5:1，看不清 | 用不透明的 `text-secondary` |
| 7 | 页面写 `z-index: 9999` | 层级战争，弹窗盖不住提示 | 用 `--z-*` 六档 |
| 8 | 阴影叠在半透明背景上 | 阴影明显偏深 | 容器改不透明 |
| 9 | 每个按钮圆角都不同 | 像三个人拼的页面 | 同族控件统一 `--radius-*` |
| 10 | 组件库变量没映射 | "改了 token 没生效" | 适配层 + 暗色/密度双检 |
