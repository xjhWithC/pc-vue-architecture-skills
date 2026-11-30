#!/usr/bin/env node
// ============================================================================
// verify.mjs — 技能包自检（发给同事前跑一次；对方拿到包也建议跑一次）
//
// 用法（在本包根目录执行）：
//   node verify.mjs
//
// 检查四件事（任何一项失败即 exit 1，并打印具体文件与原因）：
//   ① 文件齐全且非空    —— 防止"复制漏了 references/"这类最常见的事故
//   ② frontmatter 合法  —— name/description 齐全、name 合法、description 单行且无"半角冒号+空格"、
//                          无 changelog 键（任一不满足 → 整份技能**静默消失**，且不报错）
//   ③ 相对路径不悬空    —— 正文里 `references/xxx.md` / `CHECKLIST.md` / `CHANGELOG.md` 都能解析到
//   ④ 无信息泄漏        —— 不应包含具体项目名 / 绝对路径 / 内部教训编号
//
// 为什么这几条值得做成脚本：它们都属于"**错了也不报错**"的静默失败——
// 复制漏文件只表现为某个链接点不开；frontmatter 坏掉只表现为"技能不可用"。
// ============================================================================
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { auditConventions } from './scripts/conventions.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));

/** 包内应存在的文件（与 README 的结构表一一对应）。 */
const EXPECTED = [
  'README.md',
  'SKILL.md',
  'SKILL.en.md',
  'CHECKLIST.md',
  'CHANGELOG.md',
  'CONDENSED.md',
  'PROMPT.md',
  'RUNBOOK.md',
  'VERSION',
  'LICENSE',
  'verify.mjs',
  'scripts/conventions.mjs',
  'scripts/doctor.mjs',
  'scripts/env/plan.mjs',
  'scripts/env/install.mjs',
  'scripts/scaffold.mjs',
  'scripts/new-feature.mjs',
  'evals/README.md',
  'evals/cases.json',
  'evals/score.mjs',
  'evals/kit/README.md',
  'evals/kit/prompt-a-without-skill.md',
  'evals/kit/prompt-b-with-skill.md',
  'evals/kit/answers-a-without-skill.json',
  'evals/kit/answers-b-with-skill.json',
  'assets/README.md',
  'assets/samples/doctor.txt',
  'assets/samples/scaffold-tree.txt',
  'assets/samples/selftest.txt',
  'assets/samples/new-feature.txt',
  'references/workflow.md',
  'references/architecture.md',
  'references/mapping.md',
  'references/tokens.md',
  'references/pc-shell.md',
  'references/data-and-table.md',
  'references/forms.md',
  'references/auth-and-permission.md',
  'references/deploy.md',
  'references/performance.md',
  'references/testing.md',
  'references/pitfalls.md',
  'references/feedback-loop.md',
  'references/templates.md',
  'references/advanced-design.md',
  'references/decisions.md',
  'references/operations.md',
  'references/portal-extension.md',
];

/** 信息泄漏扫描（放通用写法，命中即提示人工确认）。 */
const LEAK_PATTERNS = [
  // 必须构成「盘符:\段\段」才判绝对路径；否则正则字面量（如 /fontSize:\s+/）会误报
  [/[A-Za-z]:\\[A-Za-z0-9._-]+\\[A-Za-z0-9._-]+/, 'Windows 绝对路径'],
  [/\/(?:home|Users)\/[^\s`）)]+/, 'Unix 绝对路径'],
  [/教训\s*#\d+/, '内部教训编号'],
  [/本仓|本项目/, '指向某个具体项目的措辞'],
  // 服务器信息：技能包是通用资产，不许带真实主机/账号/口令（本机回环与私有网段除外）
  [
    /\b(?!127\.|0\.)(?!10\.)(?!192\.168\.)(?!172\.(?:1[6-9]|2\d|3[01])\.)(?:\d{1,3}\.){3}\d{1,3}\b/,
    '公网 IPv4 地址',
  ],
  [/\bssh\s+[^\s@]+@[^\s]+/, 'SSH 登录串（含主机）'],
  [/(?:password|passwd|pwd)\s*[=:]\s*['"]?[^\s'"\x60*]{6,}/i, '口令赋值'],
  [/(?:mirror\.ccs|[a-z0-9-]+\.(?:tencentyun|aliyuncs)\.com)/i, '云厂商内部镜像/主机名'],
];

const problems = [];
const fail = (msg) => problems.push(msg);

// ── ① 文件齐全 ───────────────────────────────────────────────────────────────
for (const rel of EXPECTED) {
  const p = join(ROOT, rel);
  if (!existsSync(p)) {
    fail(`缺文件：${rel}`);
    continue;
  }
  if (statSync(p).size === 0) fail(`空文件：${rel}`);
}

// ── ② frontmatter 合法 ──────────────────────────────────────────────────────
const skillPath = join(ROOT, 'SKILL.md');
if (existsSync(skillPath)) {
  const lines = readFileSync(skillPath, 'utf8').split('\n');
  const end = lines.findIndex((l, i) => i > 0 && l.trim() === '---');
  if (lines[0].trim() !== '---') {
    fail('SKILL.md 第 1 行不是 frontmatter 起始 `---`');
  } else if (end < 0) {
    fail('SKILL.md 缺少 frontmatter 结束符 `---`');
  } else {
    const fm = lines.slice(1, end);
    const keys = new Set();
    for (const [i, l] of fm.entries()) {
      if (l.trim() === '') continue;
      const m = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(l);
      if (!m) {
        fail(`SKILL.md:${i + 2} 悬挂行（既不是 key: 也不是列表项）→ YAML 会解析失败：${l.slice(0, 60)}`);
        continue;
      }
      keys.add(m[1]);
      if (m[1] === 'description') {
        const v = m[2];
        if (/: /.test(v)) fail('SKILL.md description 含"半角冒号+空格"→ YAML 解析失败，技能会静默消失');
        if (/^[>|&*{[!%@`]/.test(v)) fail('SKILL.md description 以 YAML 指示符开头 → 需要加引号或改写');
        if (!v.trim()) fail('SKILL.md description 为空');
      }
    }
    for (const required of ['name', 'description', 'whenToUse']) {
      if (!keys.has(required)) fail(`SKILL.md frontmatter 缺 \`${required}:\` → 技能不会被稳定加载`);
    }
    if (keys.has('changelog')) {
      fail('SKILL.md frontmatter 含 changelog → 请移到 CHANGELOG.md（frontmatter 里的转义是静默失效高发点）');
    }
    const nameLine = fm.find((l) => l.startsWith('name:'));
    if (nameLine) {
      const name = nameLine.slice('name:'.length).trim().replace(/^["']|["']$/g, '');
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)) {
        fail(`SKILL.md name="${name}" 不符合 ^[a-z0-9]+(-[a-z0-9]+)*$ → 会被工具忽略`);
      }
    }
  }
}

// ── ③ 相对路径不悬空 ────────────────────────────────────────────────────────
// 收集所有 .md 文件，抽出反引号包裹的 *.md 引用（正文里就是这么写的），逐个解析。
const mdFiles = EXPECTED.filter((f) => f.endsWith('.md') && existsSync(join(ROOT, f)));
let refCount = 0;
for (const rel of mdFiles) {
  const src = readFileSync(join(ROOT, rel), 'utf8');
  const re = /`([A-Za-z0-9._/-]+\.md)`/g;
  for (const m of src.matchAll(re)) {
    const target = m[1];
    refCount++;
    if (target.includes('<') || target.includes('>')) continue; // 占位写法（如 `references/<名字>.md`）
    const candidates = [
      resolve(ROOT, dirname(rel), target), // 相对当前文件
      resolve(ROOT, target),               // 相对包根（正文统一写法）
    ];
    if (!candidates.some((p) => existsSync(p) && statSync(p).isFile())) {
      fail(`${rel} 引用了不存在的文件：${target}`);
    }
  }
}

// ── ④ 信息泄漏 ──────────────────────────────────────────────────────────────
for (const rel of EXPECTED.filter((f) => f.endsWith('.md'))) {
  const p = join(ROOT, rel);
  if (!existsSync(p)) continue;
  readFileSync(p, 'utf8')
    .split('\n')
    .forEach((line, i) => {
      for (const [re, label] of LEAK_PATTERNS) {
        if (re.test(line)) fail(`${rel}:${i + 1} 疑似${label}：${line.trim().slice(0, 70)}`);
      }
    });
}

// ── ⑤ 脚手架模板完整性（manifest ↔ templates/ 双向对账）──────────────────────
// 生成器最容易出的静默事故：manifest 加了、模板没加（生成到一半才报错），
// 或者模板删了、manifest 忘了删（生成出一份"少了文件"的工程，但没人发现）。
import { readdirSync } from 'node:fs';

const TPL_ROOT = join(ROOT, 'templates');
const MANIFEST = join(TPL_ROOT, '_manifest.json');
let templateCount = 0;
let featureCount = 0;
if (!existsSync(MANIFEST)) {
  fail('缺 templates/_manifest.json → 脚手架无法生成任何东西');
} else {
  let manifest = null;
  try {
    manifest = JSON.parse(readFileSync(MANIFEST, 'utf8').replace(/^\uFEFF/, ''));
  } catch (e) {
    fail(`templates/_manifest.json 不是合法 JSON：${e.message}`);
  }
  const listed = manifest?.files;
  const featureFiles = manifest?.feature;
  if (!Array.isArray(listed) || !listed.length) {
    fail('templates/_manifest.json 的 files 为空或不是数组');
  }
  if (!Array.isArray(featureFiles) || !featureFiles.length) {
    fail('templates/_manifest.json 缺 feature 数组（业务域模板清单）→ new-feature.mjs 无法工作');
  }
  if (Array.isArray(listed) && listed.length) {
    templateCount = listed.length;
    featureCount = Array.isArray(featureFiles) ? featureFiles.length : 0;
    if (new Set(listed).size !== listed.length) fail('templates/_manifest.json 的 files 有重复路径');
    for (const rel of listed) {
      const p = join(TPL_ROOT, rel);
      if (!existsSync(p)) fail(`manifest 列了但模板不存在：templates/${rel}`);
      else if (statSync(p).size === 0) fail(`模板为空：templates/${rel}`);
    }
    for (const rel of featureFiles) {
      const p = join(TPL_ROOT, 'feature', rel);
      if (!existsSync(p)) fail(`feature 清单列了但模板不存在：templates/feature/${rel}`);
      else if (statSync(p).size === 0) fail(`业务域模板为空：templates/feature/${rel}`);
    }
    // 反向：templates 下不该有清单未列的文件（否则"删了模板忘了删清单"永远发现不了）
    const walk = (dir, acc = []) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) walk(full, acc);
        else acc.push(full);
      }
      return acc;
    };
    const allowed = new Set([...listed, ...featureFiles.map((rel) => `feature/${rel}`)]);
    const onDisk = walk(TPL_ROOT)
      .map((p) => p.slice(TPL_ROOT.length + 1).split('\\').join('/'))
      .filter((rel) => rel !== '_manifest.json');
    const orphan = onDisk.filter((rel) => !allowed.has(rel));
    if (orphan.length) fail(`templates/ 下有清单未列出的文件：${orphan.slice(0, 5).join(', ')}`);
  }
}

// ── ⑥ 工程约定审计（体积 / frontmatter / 长文件目录 / 版本对账 / 许可证 / 占位符）──
// 约定只写在文档里就等于没有；这一步把它变成能红的判据。
for (const p of auditConventions({ root: ROOT, expected: EXPECTED })) fail(p);

// ── 汇总 ────────────────────────────────────────────────────────────────────
if (problems.length) {
  console.error(`[verify] ❌ 发现 ${problems.length} 个问题：\n  · ` + problems.join('\n  · '));
  process.exit(1);
}
console.log(
  `[verify] ✅ 包完整：${EXPECTED.length} 个文件齐全 / frontmatter 合法 / ` +
    `${refCount} 条相对引用全部可解析 / 无信息泄漏 / ${templateCount} 个工程模板 + ${featureCount} 个业务域模板与清单一致`,
);
