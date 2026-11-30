# 表单体系（契约 / 校验 / 键盘 / 幂等 / 联动 / 上传）

> 本文件是「PC 后台 · Vue3 架构设计」技能的分册，**不引用任何具体项目**。
> 何时读：写表单页、修"提交重复/校验不触发/离开丢数据"。

## 目录

- **1. 四种表单形态与选型**
- **2. 字段契约（比组件更重要）**
- **3. 校验：时机 / 规则 / 异步 / 错误定位**
- **4. 布局：label、列数、分组**
- **5. 键盘：Tab / Enter / Esc / Ctrl+S**
- **6. 幂等与提交态**
- **7. 离开确认、草稿与恢复**
- **8. 联动：依赖、级联清空、动态字段**
- **9. 上传、富文本、日期范围**
- **10. 超大表单（50+ 字段）**
- **11. 判据清单**

---

## 1. 四种表单形态与选型

| 形态 | 特征 | 用什么 | 不要用 |
|------|------|--------|--------|
| **简单表单** | ≤15 个字段，单列 | 一个 `el-form` + `rules` | 拆成多个组件（过度设计） |
| **分组表单** | 20–50 字段，有明确语义分组 | 多个 `el-card`/`el-collapse` 分组，共用一份 `form` 对象 | 拆成多个独立 `el-form`（校验要跑多次） |
| **分步表单** | 有先后依赖、需要中途保存 | 步骤条 + 每步一个 `el-form`，最后统一提交 | 每步独立提交（中间态会脏） |
| **表格内编辑** | 行内改几个字段 | 每行一个 `el-form` + 行级保存 | 整表一次提交（一处错全表回滚） |

**选型判据**：字段之间有没有**跨组的校验依赖**？有就共用一份 `form` + 一个 `formRef`；
没有才可以拆成独立表单。

---

## 2. 字段契约（比组件更重要）

先写 `types.ts`，再写模板。字段契约要回答五件事：

```ts
export interface OrderForm {
  customer: string;        // ① 类型：string 而不是 string | undefined
  amountYuan: string;      // ② 单位：表单里是"元"的字符串
  status: OrderStatus;     // ③ 枚举：字面量联合，不用 string
  remark: string;          // ④ 可空：用 '' 表示空，不用 null
  deliveryDate?: string;   // ⑤ 真正可选才用 ?
}
```

| 决定 | 约定 | 理由 |
|------|------|------|
| 数字字段 | 用 string 承接输入，提交前转换 | `input type=number` 在中文输入法与科学计数法下会给出意外值 |
| 金额 | 表单存"元"字符串，提交转"分"整数 | 浮点误差与精度截断（详见 `references/pitfalls.md`） |
| 空值 | 文本用 `''`，数值用 `null` 或 `0`（按后端契约二选一，全站统一） | 混用 `''`/`null`/`undefined` 是"提交后为空"的主因 |
| 枚举 | 字面量联合 + 常量映射表 | 直接渲染后端码值会出现英文/数字 |
| ID | `string` | 后端 long 超过 2^53 会丢精度 |
| 默认值 | 新建时显式给默认值（不要依赖组件默认） | 否则"重置"后字段是 `undefined` |

**深拷贝的坑**：编辑页拿到详情后用 `Object.assign(form, detail)`，
不要 `form = detail`（会直接改到缓存对象）；也不要在 `watch` 里递归克隆（大表单会卡）。

---

## 3. 校验：时机 / 规则 / 异步 / 错误定位

| 时机 | 做法 | 理由 |
|------|------|------|
| 输入时 | **不校验**（除格式提示） | 边打边报红会打断输入 |
| 失焦 | 单字段校验（`trigger: 'blur'`） | 用户填完一项就知道对不对 |
| 提交 | 全量校验 | 兜底；失败必须定位 |
| 服务端返回 | 字段级错误**回填到表单** | 只在顶部弹 toast 等于让用户自己找 |

```ts
const rules: FormRules<OrderForm> = {
  customer: [{ required: true, message: '请填写客户名称', trigger: 'blur' }],
  amountYuan: [
    { required: true, message: '请填写金额', trigger: 'blur' },
    { pattern: /^\d+(\.\d{1,2})?$/, message: '金额格式应为 0.00', trigger: 'blur' },
  ],
};
```

**首个错误必须可见**（长表单里报错在屏幕外 = 没报）：

```ts
function focusFirstError(): void {
  const item = document.querySelector('.el-form-item.is-error');
  item?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  item?.querySelector<HTMLInputElement>('input')?.focus();
}
```

**异步校验**（唯一性检查一类）的四条纪律：

1. 只对**单个字段**做，不要整表异步；
2. 必须防抖（≥300ms）+ 取消上一次请求；
3. 异步校验失败时**不能阻塞提交**（网络错误不等于"校验不通过"）；
4. 服务端必须**再校验一次**（前端异步校验只是体验）。

**服务端字段错误回填**：

```ts
// 后端返回 { errors: [{ field: 'customer', message: '客户已停用' }] }
for (const item of payload.errors) {
  formRef.value?.scrollToField(item.field);
  // 用 setFields 一类 API 注入错误，而不是手改 DOM
}
```

---

## 4. 布局：label、列数、分组

| 项 | 约定 | 说明 |
|----|------|------|
| label 方式 | 右对齐 + 固定宽（如 96/112）或顶部对齐 | 同一系统内**只选一种** |
| 列数 | 桌面 2 列（宽字段 1 列）；容器 <900 时降为 1 列 | 3 列在 1366 上会挤 |
| 分组 | 语义分组 + 组间 24 | 不要用分割线堆出 6 个组 |
| 字段顺序 | 按用户的填写心智，不按数据库字段顺序 | 先"做什么"再"补充信息" |
| 必填标识 | 只标必填 | 全标星等于没标 |
| 帮助文字 | 字段下方灰字，≤2 行 | 长说明用 tooltip |

**label 宽度用 token**，不要在每行写 `label-width="96px"`：

```css
.form {
  --form-label-width: 112px;
}
```

---

## 5. 键盘：Tab / Enter / Esc / Ctrl+S

PC 用户有键盘，这是与移动端最大的差别。

| 键 | 期望行为 | 实现 |
|----|---------|------|
| Tab | 按视觉顺序移动，焦点环可见 | 不要给容器加 `tabindex`；不要用正数 `tabindex` |
| Enter | 在单行输入里触发提交（**且只触发一次**） | 表单 `@submit.prevent`；按钮 `native-type="submit"` |
| Esc | 关闭弹层 / 取消编辑 | 弹层组件自带；自研弹层必须补 |
| Ctrl/Cmd + S | 保存（可选，但很受欢迎） | 全局 `keydown` 监听，注意在输入框内不要劫持 |
| Shift + Tab | 反向移动 | 不需要额外实现，但焦点环必须可见 |
| 方向键 | 在单选组/标签页内切换 | 组件库通常已实现 |

**焦点管理三件套**（弹层必须）：

1. 打开时把焦点移入第一个可交互元素；
2. 打开期间 Tab 不能跑到弹层外（focus trap）；
3. 关闭后焦点回到**触发它的元素**（不是 body）。

```ts
const trigger = ref<HTMLElement | null>(null);
function open(event: MouseEvent): void {
  trigger.value = event.currentTarget as HTMLElement;
  visible.value = true;
}
function close(): void {
  visible.value = false;
  trigger.value?.focus();
}
```

---

## 6. 幂等与提交态

**重复提交的四种来源**：双击、回车连按、网络慢时重复点击、请求重试。

```ts
const submitting = ref(false);

async function submit(): Promise<void> {
  if (submitting.value) return;      // ① 入口守卫
  submitting.value = true;
  try {
    await save(form);
  } finally {
    submitting.value = false;        // ② 必须 finally，否则失败后永远卡在"保存中"
  }
}
```

再加两件事：

- 按钮 `:loading="submitting"` + `:disabled="submitting"`（视觉与行为一致）；
- 服务端用**幂等键**（提交时带一个一次性 token），防止"前端拦住了但网络重试仍重复"。

**失败后的三个必须**：保留用户输入、恢复按钮、给出**可执行**的错误（"稍后重试" vs "客户编码重复，请修改"）。

---

## 7. 离开确认、草稿与恢复

| 场景 | 做法 |
|------|------|
| 有脏数据时离开 | `onBeforeRouteLeave` 确认；`beforeunload` 兜底浏览器关闭 |
| 关闭标签页 | 同上（`beforeunload` 只在有脏数据时挂载，否则会弹得让人烦） |
| 长表单草稿 | 每 10 秒或失焦时存 localStorage（**只存草稿，不存令牌**），进入时提示"恢复上次填写" |
| 提交成功 | 清草稿 + 清脏标记 + 跳转 |

```ts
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

**草稿的边界**：草稿里**不许**存文件对象、令牌、权限信息；只存纯文本字段。

---

## 8. 联动：依赖、级联清空、动态字段

**级联清空是最高频的联动 bug**：改了"省"，"市"还是旧值。
规则：**上游变化时，下游必须显式清空并重新拉选项**。

```ts
watch(() => form.province, async (next, prev) => {
  if (next === prev) return;
  form.city = '';
  form.district = '';
  cities.value = next ? await fetchCities(next) : [];
});
```

| 联动类型 | 注意 |
|---------|------|
| 下拉级联 | 清空下游 + 重新拉选项 + 选项请求要能取消（快速切换会竞态） |
| 字段显隐 | 隐藏的字段**必须从提交数据里剔除**（否则后端收到不该有的字段） |
| 动态字段组 | 用 `v-for` + 稳定 key（用 uuid，不要用 index） |
| 只读联动 | 由 A 算出 B 时，B 要标记为"自动计算"并禁止手改（否则用户改了又被覆盖） |

---

## 9. 上传、富文本、日期范围

**上传**：

- 限制类型与大小在**选择前**（`accept` + 选择后校验），不要等上传完再报错；
- 大文件走分片 + 断点续传（后端配合）；
- 上传中要能取消；
- 图片上传后要**压缩**（PC 截图常见 3–5MB，直接传会让列表页变慢）。

**富文本**：

- 只信任后端清洗；前端 `v-html` 必须 sanitize（结构门禁 S5）；
- 粘贴 Word 内容会产生大量内联样式，必须做粘贴过滤；
- 富文本编辑器的体积通常是 300–600KB，**必须动态 import**。

**日期范围**：

- 用 `[start, end]` 元组，不要用两个独立字段（顺序/空值校验会漏）；
- 后端统一用 `YYYY-MM-DD` 或时间戳，**不要用本地时区字符串**；
- 快捷选项（今天/近 7 天/本月）比日历更重要，用户 90% 点快捷。

---

## 10. 超大表单（50+ 字段）

| 问题 | 手段 |
|------|------|
| 渲染慢 | 分组折叠（默认只展开第一组）+ 分组懒渲染 |
| 校验慢 | 分组校验（提交时全量，但失败只展开第一组错误） |
| 找字段难 | 顶部字段搜索（高亮 + 滚动到该字段） |
| 保存慢 | 只提交 dirty 字段（后端支持 PATCH） |
| 恢复难 | 草稿 + "上次修改于 xx"提示 |

**不要**用"多页签"承载超大表单：用户会忘记自己填过哪一页，提交时才发现漏填。

---

## 11. 判据清单

- [ ] 双击保存只产生一条记录
- [ ] 校验失败时，首个错误字段被滚到视口中间并获得焦点
- [ ] 服务端字段错误能回填到对应字段（不是只弹一个 toast）
- [ ] 有未保存修改时，点侧栏 / 关标签 / 刷新都会提示
- [ ] 全部操作可以用键盘完成（Tab 顺序 = 视觉顺序，焦点环可见）
- [ ] Enter 在单行输入里提交，在 textarea 里换行（不提交）
- [ ] 级联下拉切换上游后，下游已清空且选项已重拉
- [ ] 隐藏字段不进入提交数据
- [ ] 提交失败后用户输入完整保留，按钮恢复可点
- [ ] 金额按"分"提交、按"元"展示，且 `12.345` 被拦下
