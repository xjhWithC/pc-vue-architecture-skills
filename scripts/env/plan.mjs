// ============================================================================
// scripts/env/plan.mjs — 环境组件清单 + 安装计划（数据层，不执行任何命令）
//
// 为什么把"检查什么"和"怎么装"分开：doctor 只读（安全，可在别人机器上跑），
// install 才写（装包、改 PATH）。两者共用同一份清单，避免"体检说缺 X、安装却不知道 X 怎么装"。
//
// 范围：**PC 后台 = 一个浏览器端**。没有"多端/跨端"这回事，
// 所以清单里只有"跑一个 Vue3 中后台 + 验它"所需的工具，不含任何桌面壳或移动端工具链。
//
// 约定：plan 里 `cmd` 必须是可以直接执行的命令（--apply 会真跑）；
//       `notes` 只给人看（自证方法、失败时的替代路径），脚本绝不执行 notes。
// ============================================================================

/** 依赖等级：required 缺了就干不了活；recommended 强烈建议；optional 按需。 */
export const LEVELS = ['required', 'recommended', 'optional'];

export const LEVEL_LABELS = {
  required: '必需',
  recommended: '建议',
  optional: '可选',
};

/** 静态边界：与是否装工具无关的"脚本不负责"，必须老实说。 */
export const BOUNDARIES = [
  '浏览器支持矩阵由团队定（Vue 3 不支持 IE11）；脚本只能发现本机已有的浏览器，不能替你决定内核底线',
  'Nginx / Docker 只在"本地验证生产配置"时需要；真正上线由运维或发布流水线执行',
  '内网证书、域名、单点登录、发布权限属于组织流程，脚本不碰',
  '本技能只覆盖 PC 后台（浏览器端）；桌面客户端与移动端不在范围内',
];

/** 平台键：只分三档，因为安装命令基本只按这三档分叉。 */
export function platformKey() {
  if (process.platform === 'win32') return 'win';
  if (process.platform === 'darwin') return 'mac';
  return 'linux';
}

/**
 * 组件清单。
 * detect: { cmd, args, expect? } | { env: [k] } | { files: [模板路径] }
 *   - files 里的 ${VAR} 由 doctor 用 process.env 展开（兼容 ${ProgramFiles(x86)}）
 *   - expect 是"输出必须含"的正则：退出码 0 但输出不含它 → 判 fail（防"命令存在但不是它"）
 * minMajor: 主版本下限（低于则 fail 并给出升级提示）
 * hostOnly: 只在指定平台有意义（其它平台自动 skip，不进统计）
 */
export const COMPONENTS = [
  {
    id: 'node',
    label: 'Node.js（≥ 20.19，Vite 6 要求）',
    level: 'required',
    detect: { cmd: 'node', args: ['--version'], expect: '^v\\d+' },
    minMajor: 20,
    install: {
      win: {
        mode: 'auto',
        cmd: ['winget install --id OpenJS.NodeJS.LTS -e --accept-package-agreements --accept-source-agreements'],
        notes: ['重开终端后 node -v 应 ≥ v20.19', 'winget 在受限网络下会失败：改用官网 msi，或用 nvm-windows'],
      },
      mac: { mode: 'auto', cmd: ['brew install node@22', 'brew link --overwrite node@22'], notes: ['node -v 应 ≥ v20.19'] },
      linux: { mode: 'manual', cmd: [], notes: ['用发行版包管理器或 nvm 安装 Node 20/22', 'node -v 应 ≥ v20.19'] },
    },
  },
  {
    id: 'pnpm',
    label: 'pnpm（≥ 9，锁文件与依赖一致性）',
    level: 'required',
    detect: { cmd: 'pnpm', args: ['--version'], expect: '^\\d+\\.' },
    minMajor: 9,
    install: {
      win: { mode: 'auto', cmd: ['corepack enable', 'corepack prepare pnpm@latest --activate'], notes: ['pnpm -v 应 ≥ 9'] },
      mac: { mode: 'auto', cmd: ['corepack enable', 'corepack prepare pnpm@latest --activate'], notes: ['pnpm -v 应 ≥ 9'] },
      linux: { mode: 'auto', cmd: ['corepack enable', 'corepack prepare pnpm@latest --activate'], notes: ['若 corepack 不可用：npm i -g pnpm'] },
    },
  },
  {
    id: 'git',
    label: 'Git（分支锚 / 门禁基线 / 产物与源码同源核对）',
    level: 'required',
    detect: { cmd: 'git', args: ['--version'], expect: '^git version' },
    install: {
      win: { mode: 'auto', cmd: ['winget install --id Git.Git -e --accept-package-agreements --accept-source-agreements'], notes: ['重开终端后 git --version 自证'] },
      mac: { mode: 'auto', cmd: ['brew install git'], notes: ['git --version 自证'] },
      linux: { mode: 'manual', cmd: [], notes: ['sudo apt install git（或发行版等价命令）'] },
    },
  },
  {
    id: 'chromium',
    label: '桌面浏览器（Chrome / Edge / Chromium 任一：手测与 E2E 都靠它）',
    level: 'recommended',
    detect: {
      files: [
        '${ProgramFiles}\\Google\\Chrome\\Application\\chrome.exe',
        '${ProgramFiles(x86)}\\Microsoft\\Edge\\Application\\msedge.exe',
        '${LOCALAPPDATA}\\Google\\Chrome\\Application\\chrome.exe',
        '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
        '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
        '/usr/bin/google-chrome',
        '/usr/bin/chromium',
        '/usr/bin/microsoft-edge',
      ],
    },
    install: {
      win: { mode: 'auto', cmd: ['winget install --id Google.Chrome -e --accept-package-agreements --accept-source-agreements'], notes: ['企业内网常由 IT 统一下发，别自己装'] },
      mac: { mode: 'auto', cmd: ['brew install --cask google-chrome'], notes: ['或直接用系统自带 Safari 手测，但 E2E 仍需 Chromium'] },
      linux: { mode: 'manual', cmd: [], notes: ['用发行版包管理器安装 chromium 或 google-chrome'] },
    },
  },
  {
    id: 'playwright-browsers',
    label: 'Playwright 浏览器内核（E2E / 视觉回归的确定性来源）',
    level: 'optional',
    detect: {
      files: ['${LOCALAPPDATA}\\ms-playwright', '${HOME}/Library/Caches/ms-playwright', '${HOME}/.cache/ms-playwright'],
    },
    install: {
      win: { mode: 'manual', cmd: [], notes: ['在**工程目录**执行 pnpm exec playwright install chromium（装在本机缓存，不在工程里）'] },
      mac: { mode: 'manual', cmd: [], notes: ['在**工程目录**执行 pnpm exec playwright install chromium'] },
      linux: { mode: 'manual', cmd: [], notes: ['在**工程目录**执行 pnpm exec playwright install --with-deps chromium（需 sudo）'] },
    },
  },
  {
    id: 'nginx',
    label: 'Nginx（本地验证生产配置：history fallback / 缓存头 / 反向代理）',
    level: 'optional',
    detect: { cmd: 'nginx', args: ['-v'], expect: 'nginx version' },
    install: {
      win: { mode: 'auto', cmd: ['winget install --id nginx.nginx -e --accept-package-agreements --accept-source-agreements'], notes: ['内网机更常见的是直接下 zip 解压（免安装、免管理员）'] },
      mac: { mode: 'auto', cmd: ['brew install nginx'], notes: ['brew services start nginx'] },
      linux: { mode: 'manual', cmd: [], notes: ['sudo apt install nginx'] },
    },
  },
  {
    id: 'docker',
    label: 'Docker（本地按生产镜像验一次产物）',
    level: 'optional',
    detect: { cmd: 'docker', args: ['--version'], expect: '^Docker version' },
    install: {
      win: { mode: 'manual', cmd: [], notes: ['装 Docker Desktop（GUI，需 WSL2 与虚拟化）', '装完 docker --version 自证'] },
      mac: { mode: 'manual', cmd: [], notes: ['装 Docker Desktop（GUI）', '装完 docker --version 自证'] },
      linux: { mode: 'manual', cmd: [], notes: ['sudo apt install docker.io && sudo usermod -aG docker $USER（需重新登录）'] },
    },
  },
];

/** 该组件在当前平台是否适用（不适用就不进统计，避免假红）。 */
export function appliesHere(comp, platform) {
  if (comp.hostOnly && comp.hostOnly !== platform) return false;
  return true;
}

/**
 * 取某组件的安装计划。
 * @returns {{mode: 'auto'|'manual'|'impossible', cmd: string[], notes: string[]}}
 */
export function installFor(comp, platform) {
  const plan = comp.install?.[platform];
  if (!plan) return { mode: 'impossible', cmd: [], notes: [`本机（${platform}）无法提供该组件；请在对应平台上完成`] };
  return { mode: plan.mode, cmd: plan.cmd || [], notes: plan.notes || [] };
}
