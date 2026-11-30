// ============================================================================
// scripts/conventions.mjs — 技能包「工程约定审计」
//
// 为什么要有它：技能包的硬约定（体积、frontmatter、长文件目录、版本对账、许可署名、
// 可移植路径、无占位符）**只写在文档里就没有人守** —— 包括我自己。
// 所以把它们做成可复跑的判据，让 `verify.mjs` 与 CI 都能红。
//
// 用法（库）：
//   import { auditConventions } from './conventions.mjs';
//   const problems = auditConventions({ root, expected });
//
// 判据来源（公开约定，非本项目发明）：
//   · SKILL.md 正文 ≤500 行、≈tokens ≤5200（官方建议 1500–5000）
//   · name ≤64 且 ^[a-z0-9]+(-[a-z0-9]+)*$；description ≤1024、单行、不含"半角冒号+空格"
//   · references/*.md 超过 100 行必须有「## 目录」
//   · 可执行脚本目录用 scripts/（与官方一致）；残留 tools/ 会让人找错地方
//   · LICENSE 必须真署名（占位符 = 收包方没有合法复用依据）
//   · 禁盘符绝对路径（可移植性）
//   · 正文禁 TODO/待补/FIXME 占位符（半成品比没写更危险）
// ============================================================================
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** 粗估 token：中文≈1 字 1 token，其余≈3.5 字符 1 token（保守，只看量级） */
export function estimateTokens(text) {
  const cjk = (text.match(/[\u4e00-\u9fff]/g) || []).length;
  const chars = [...text].length;
  return Math.round(cjk + (chars - cjk) / 3.5);
}

/**
 * 审计一个技能包目录。
 * @param {{root: string, expected?: string[]}} opts
 * @returns {string[]} 问题列表（空数组 = 通过）
 */
export function auditConventions({ root, expected = [] }) {
  const problems = [];
  const skillPath = join(root, 'SKILL.md');
  if (!existsSync(skillPath)) return ['SKILL.md 不存在，无法审计'];

  const raw = readFileSync(skillPath, 'utf8');
  const lines = raw.split('\n');
  const end = lines.findIndex((l, i) => i > 0 && l.trim() === '---');
  if (end < 0) return ['SKILL.md 缺少 frontmatter 结束符 ---'];

  const fm = lines.slice(1, end);
  const pickFm = (key) => (fm.find((l) => l.startsWith(key + ':')) || '').slice(key.length + 1).trim();
  const nameVal = pickFm('name');
  const desc = pickFm('description');

  // ── frontmatter 约定 ──
  if ([...nameVal].length > 64) problems.push(`name 超 64 字符（${[...nameVal].length}）`);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(nameVal)) problems.push(`name="${nameVal}" 不符合 ^[a-z0-9]+(-[a-z0-9]+)*$`);
  if ([...desc].length > 1024) problems.push(`description 超 1024 字符（${[...desc].length}）`);
  if (/: /.test(desc)) problems.push('description 含"半角冒号+空格"→ YAML 会解析失败，整份技能静默消失');
  if (!pickFm('whenToUse')) problems.push('缺 whenToUse（加载方靠它判断何时加载；缺了会乱加载或干脆不加载）');

  // ── 体积约定 ──
  const bodyLines = lines.length - end - 1;
  if (bodyLines > 500) problems.push(`SKILL.md 正文 ${bodyLines} 行 > 500 → 应拆到 references/`);
  const bodyTokens = estimateTokens(raw);
  if (bodyTokens > 5200) problems.push(`SKILL.md ≈${bodyTokens} tokens > 5200（官方建议 1500–5000）→ 常驻加载成本过高`);

  // ── 长分册必须有目录：没有目录 = 模型只能整篇读 = 按需加载失效 ──
  for (const rel of expected.filter((f) => f.startsWith('references/') && f.endsWith('.md'))) {
    const p = join(root, rel);
    if (!existsSync(p)) continue;
    const t = readFileSync(p, 'utf8');
    if (t.split('\n').length > 100 && !/##\s*目录/.test(t)) {
      problems.push(`${rel} 超过 100 行但没有「## 目录」→ 模型难以按需定位`);
    }
    if (!/^#\s+\S/.test(t.trimStart())) problems.push(`${rel} 首行不是一级标题（# 标题）→ 分册无法被识别`);
  }

  // ── 目录约定：用 scripts/，旧 tools/ 不许残留（两份并存 = 下一个人找错）──
  if (existsSync(join(root, 'tools'))) {
    problems.push('存在 tools/ 目录 → 本包约定是 scripts/；两份并存会让人（和 agent）找错地方');
  }
  if (!/scripts[/]/.test(raw)) problems.push('SKILL.md 未提到 scripts/ 目录 → 可执行层不可发现');

  // ── 版本一致性（frontmatter.version ↔ VERSION 文件）──
  // 踩过：只改了 SKILL.md 的 version，VERSION 文件没跟上，而没有任何判据能发现。
  const verPath = join(root, 'VERSION');
  if (existsSync(verPath)) {
    const fileVer = readFileSync(verPath, 'utf8').trim();
    const fmVer = pickFm('version');
    if (!fmVer) {
      problems.push('SKILL.md frontmatter 缺 version:（与 VERSION 文件无法对账）');
    } else if (!fileVer.startsWith(fmVer) && !fmVer.startsWith(fileVer.split('.').slice(0, 2).join('.'))) {
      problems.push(`版本不一致：SKILL.md version=${fmVer}，VERSION 文件=${fileVer}`);
    }
  }

  // ── 许可证 ──
  const licPath = join(root, 'LICENSE');
  if (!existsSync(licPath)) {
    problems.push('缺 LICENSE → 收包方没有合法复用/修改依据');
  } else {
    const lic = readFileSync(licPath, 'utf8');
    if (/请替换|<[^>\n]*(姓名|公司|your name)[^>\n]*>/i.test(lic)) {
      problems.push('LICENSE 仍含占位符（<姓名/公司名>）→ 发人前必须署名');
    }
  }

  // ── 可移植性：禁盘符绝对路径（示例代码里的环境变量提示不算）──
  for (const file of ['SKILL.md', 'RUNBOOK.md', 'README.md', ...expected.filter((f) => f.endsWith('.md'))]) {
    const p = join(root, file);
    if (!existsSync(p)) continue;
    const text = readFileSync(p, 'utf8');
    const m = /[A-Za-z]:\\[A-Za-z0-9._-]+\\[A-Za-z0-9._-]+/.exec(text);
    if (m) problems.push(`${file} 含盘符绝对路径（${m[0]}）→ 换机器即失效，改用相对路径`);
  }

  // ── 半成品扫描：TODO/待补/FIXME 出现在正文里，读者会当成"已覆盖" ──
  for (const rel of ['SKILL.md', 'README.md', ...expected.filter((f) => f.endsWith('.md'))]) {
    const p = join(root, rel);
    if (!existsSync(p)) continue;
    const hits = readFileSync(p, 'utf8')
      .split('\n')
      .map((l, i) => [i + 1, l])
      .filter(([, l]) => /\bTODO\b|\bFIXME\b|待补(?!充)|此处省略/.test(l));
    if (hits.length) {
      problems.push(`${rel} 含 ${hits.length} 处占位符（行 ${hits.map(([i]) => i).join(',')}）→ 半成品会误导使用方`);
    }
  }

  return problems;
}
