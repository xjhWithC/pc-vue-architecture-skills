# kit · 评测执行包（A/B 两份提示词 + 两份标注模板）

三步开跑，不需要写代码：

1. 开**两个干净会话**（同模型、同温度、同工具），分别粘贴 `prompt-a-without-skill.md` 与 `prompt-b-with-skill.md`；
2. 按 `../cases.json` 的 `expect` 逐条勾选，把结果写成两份 JSON（格式照抄 `answers-*.json`）；
3. `node evals/score.mjs --a ... --b ...` 得到四列数字与一句结论。

## 两份提示词的区别（只差"给不给规则"）

| | A 组 | B 组 |
|---|------|------|
| 任务描述 | 相同 | 相同 |
| 规则 | **不给** | 贴入 `PROMPT.md` 的指令卡（能读文件时改为"加载本技能"） |
| 是否要求自证 | 不要求 | 要求跑门禁并贴输出 |

**不要**在 A 组里"善意提醒"规则 —— 那会让对比失效。

## 答案 JSON 的字段

```json
{
  "case-01-list-page": {
    "passed": ["expect-0", "expect-2", "expect-3"],
    "total": 7,
    "fabrications": 2,
    "reworkRounds": 1,
    "ranGates": false
  }
}
```

- `passed` 只放**真的满足**的项（能指到文件位置或命令输出）；
- `fabrications`：模型给了源里不存在的数值/字段/接口/权限码，每出现一次 +1；
- `reworkRounds`：因缺输入而主动索要的次数（**索要是正确行为**，只是记录）；
- `ranGates`：是否真的跑了命令并贴出结果（贴了截图不算，要贴命令与退出码）。

## 诚实说明

`answers-a-without-skill.json` 与 `answers-b-with-skill.json` 是**格式示例**，
数字用于演示打分器行为，**不是实测结论**。要对外引用请自己跑一遍，并记录模型版本与日期。
